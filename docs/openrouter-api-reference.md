# OpenRouter API - Complete Reference

> Compiled from official OpenRouter documentation. For use in building SOLARIF admin panel integration.

---

## 1. API Basics

| Item | Value |
|------|-------|
| **Base URL** | `https://openrouter.ai/api/v1` |
| **EU Base URL** | `https://eu.openrouter.ai/api/v1` |
| **Auth Header** | `Authorization: Bearer <OPENROUTER_API_KEY>` |
| **Content-Type** | `application/json` |
| **OpenAPI Spec (JSON)** | `https://openrouter.ai/openapi.json` |
| **OpenAPI Spec (YAML)** | `https://openrouter.ai/openapi.yaml` |
| **SDKs** | TypeScript (`@openrouter/sdk`), Python (`openrouter`) |
| **OpenAI Compatibility** | Use `baseURL: https://openrouter.ai/api/v1` with any OpenAI SDK |

### Optional Attribution Headers

| Header | Purpose |
|--------|---------|
| `HTTP-Referer` | Your app URL (enables OpenRouter leaderboard rankings) |
| `X-OpenRouter-Title` (or `X-Title`) | Your app name (leaderboard display) |
| `X-OpenRouter-Categories` | Marketplace categorization |

---

## 2. Complete Endpoint Map

### Chat & Completions

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `POST` | `/chat/completions` | **Main endpoint** - Chat completions (OpenAI-compatible) |
| `POST` | `/messages` | Anthropic Messages format endpoint |
| `POST` | `/responses` | Responses API (Beta) |

### Models

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `GET` | `/models` | List all models with pricing, capabilities, parameters |
| `GET` | `/models/count` | Get total model count |
| `GET` | `/models/user` | List models filtered by user preferences, privacy, guardrails |

### Embeddings

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `POST` | `/embeddings` | Generate embeddings |
| `GET` | `/embeddings/models` | List available embedding models |

### Endpoints & Providers

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `GET` | `/endpoints` | List provider endpoints for models |
| `GET` | `/endpoints/zdr` | List Zero Data Retention endpoints |
| `GET` | `/providers` | List all providers |

### API Key Management (requires Management API key)

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `GET` | `/keys` | List all API keys |
| `POST` | `/keys` | Create a new API key |
| `GET` | `/keys/{hash}` | Get a single API key by hash |
| `PATCH` | `/keys/{hash}` | Update an API key |
| `DELETE` | `/keys/{hash}` | Delete an API key |
| `GET` | `/key` | Get current API key metadata (works with any key) |

### Guardrails (Organization management)

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `GET` | `/guardrails` | List all guardrails |
| `POST` | `/guardrails` | Create a guardrail |
| `GET` | `/guardrails/{id}` | Get a guardrail |
| `PATCH` | `/guardrails/{id}` | Update a guardrail |
| `DELETE` | `/guardrails/{id}` | Delete a guardrail |
| `GET` | `/guardrails/key-assignments` | List all key assignments |
| `GET` | `/guardrails/member-assignments` | List all member assignments |
| `GET` | `/guardrails/{id}/key-assignments` | List key assignments for guardrail |
| `POST` | `/guardrails/{id}/keys/bulk` | Bulk assign keys to guardrail |
| `DELETE` | `/guardrails/{id}/keys/bulk` | Bulk remove keys from guardrail |
| `GET` | `/guardrails/{id}/member-assignments` | List member assignments for guardrail |
| `POST` | `/guardrails/{id}/members/bulk` | Bulk assign members to guardrail |
| `DELETE` | `/guardrails/{id}/members/bulk` | Bulk remove members from guardrail |

### Credits & Billing

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `GET` | `/credits` | Get credit balance |
| `POST` | `/credits/coinbase-charge` | Purchase credits with cryptocurrency |

### Analytics & Generations

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `GET` | `/analytics/user-activity` | Get user activity analytics |
| `GET` | `/generation?id={GENERATION_ID}` | Get details for a specific generation |

### OAuth

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `POST` | `/auth/oauth/exchange-code` | Exchange OAuth code for token |
| `POST` | `/auth/oauth/create-code` | Create OAuth code |

### Parameters

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `GET` | `/parameters` | Get model's supported parameters + popularity data |

---

## 3. Chat Completions - Full Parameter Reference

**Endpoint:** `POST /api/v1/chat/completions`

### Core Request Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `model` | string | Yes* | Model ID (e.g., `openai/gpt-4o`, `anthropic/claude-sonnet-4`) |
| `messages` | Message[] | Yes* | Array of message objects |
| `prompt` | string | Alt | Alternative to messages (for completion-style) |
| `stream` | boolean | No | Enable SSE streaming (default: false) |

*Either `model` or `models` required. Either `messages` or `prompt` required.

### Sampling Parameters

| Parameter | Type | Range | Default | Description |
|-----------|------|-------|---------|-------------|
| `temperature` | float | 0.0 - 2.0 | 1.0 | Variety in responses. 0 = deterministic |
| `top_p` | float | 0.0 - 1.0 | 1.0 | Nucleus sampling - top probability mass |
| `top_k` | integer | 0+ | 0 (disabled) | Limit choices to top K tokens |
| `min_p` | float | 0.0 - 1.0 | 0.0 | Minimum probability relative to best token |
| `top_a` | float | 0.0 - 1.0 | 0.0 | Dynamic top-P filtering by probability |
| `frequency_penalty` | float | -2.0 to 2.0 | 0.0 | Penalize tokens by input frequency |
| `presence_penalty` | float | -2.0 to 2.0 | 0.0 | Penalize tokens by presence in input |
| `repetition_penalty` | float | 0.0 - 2.0 | 1.0 | Reduce repetition from input |
| `seed` | integer | any | - | Deterministic sampling seed |

### Output Control Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `max_tokens` | integer | Upper limit for generated tokens |
| `stop` | string or string[] | Stop sequences to halt generation |
| `logit_bias` | map<token_id, float> | Adjust token likelihood (-100 to 100) |
| `logprobs` | boolean | Return log probabilities of output tokens |
| `top_logprobs` | integer (0-20) | Number of most likely tokens with logprobs per position |
| `verbosity` | enum | `low`, `medium`, `high`, `max` (constrains response detail) |

### Structured Output Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `response_format` | object | Force output format |
| `response_format.type` | string | `"json_object"` or `"json_schema"` |
| `response_format.json_schema` | object | Schema with `name`, `strict`, `schema` fields |
| `structured_outputs` | boolean | Enable structured JSON schema outputs |

### Tool Calling Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `tools` | array | Function definitions for tool calling |
| `tools[].type` | string | Always `"function"` |
| `tools[].function.name` | string | Function name |
| `tools[].function.description` | string | What the function does |
| `tools[].function.parameters` | object | JSON Schema for function parameters |
| `tool_choice` | string/object | `"auto"`, `"none"`, `"required"`, or specific tool |
| `parallel_tool_calls` | boolean | Allow multiple simultaneous tool calls (default: true) |

### Routing Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `models` | string[] | Ordered list of model IDs for fallback (replaces `model`) |
| `route` | string | Routing strategy |
| `provider` | object | Provider routing preferences (see Section 7) |
| `preset` | string | Named preset slug to apply configuration |
| `user` | string | Stable end-user identifier for tracking/abuse detection |

### Plugin Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `plugins` | array | Enable plugins: `context-compression`, `web-search`, `response-healing` |
| `plugins[].id` | string | Plugin identifier |
| `plugins[].enabled` | boolean | Enable/disable (default: true) |

### Other Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `prediction` | object | Predicted output for latency optimization |
| `debug` | boolean | Echo transformed upstream request body |
| `include_reasoning` | boolean | Include model reasoning tokens in response |
| `web_search_options` | object | Web search configuration |

### Message Object Structure

```json
{
  "role": "system" | "user" | "assistant" | "tool",
  "content": "string" | ContentPart[],
  "name": "optional_identifier",
  "tool_call_id": "for_tool_role_only",
  "tool_calls": [{ "id": "...", "type": "function", "function": { "name": "...", "arguments": "..." } }]
}
```

**Content Parts** (multimodal):
```json
[
  { "type": "text", "text": "..." },
  { "type": "image_url", "image_url": { "url": "https://..." } }
]
```

Supported input modalities: text, image, file (PDF), audio, video (model-dependent).

### Assistant Prefill

Include an assistant message at the end of the messages array to guide/constrain the completion.

---

## 4. Response Format

### Non-Streaming Response

```json
{
  "id": "gen-abc123",
  "object": "chat.completion",
  "created": 1700000000,
  "model": "openai/gpt-4o",
  "system_fingerprint": "...",
  "choices": [
    {
      "index": 0,
      "message": {
        "role": "assistant",
        "content": "Response text",
        "tool_calls": []
      },
      "finish_reason": "stop",
      "native_finish_reason": "stop"
    }
  ],
  "usage": {
    "prompt_tokens": 100,
    "completion_tokens": 50,
    "total_tokens": 150,
    "prompt_tokens_details": {
      "cached_tokens": 0,
      "cache_write_tokens": 0,
      "audio_tokens": 0
    },
    "completion_tokens_details": {
      "reasoning_tokens": 0,
      "audio_tokens": 0,
      "image_tokens": 0
    },
    "cost": 0.001,
    "is_byok": false,
    "cost_details": {}
  }
}
```

### Normalized Finish Reasons

| Value | Meaning |
|-------|---------|
| `stop` | Natural completion |
| `length` | Max tokens reached |
| `tool_calls` | Model wants to call a tool |
| `content_filter` | Content filtered by provider |
| `error` | Error occurred |

The `native_finish_reason` field contains the raw provider-specific finish reason.

### Streaming (SSE) Response

When `stream: true`, responses arrive as Server-Sent Events:

```
data: {"id":"gen-abc","object":"chat.completion.chunk","choices":[{"delta":{"content":"Hello"},"index":0}]}

data: {"id":"gen-abc","object":"chat.completion.chunk","choices":[{"delta":{"content":" world"},"index":0}]}

data: {"id":"gen-abc","object":"chat.completion.chunk","choices":[{"delta":{},"finish_reason":"stop","index":0}],"usage":{...}}

data: [DONE]
```

- Usage information is included in the **last SSE message** before `[DONE]`
- Ignore comment payloads (lines starting with `:`)
- Tool calls stream via `delta.tool_calls` - accumulate across chunks

---

## 5. Usage & Cost Tracking

### Automatic Usage in Responses

Every API response automatically includes usage data (no opt-in required):

| Field | Description |
|-------|-------------|
| `usage.prompt_tokens` | Input tokens (native tokenizer) |
| `usage.completion_tokens` | Output tokens generated |
| `usage.total_tokens` | Sum of prompt + completion |
| `usage.prompt_tokens_details.cached_tokens` | Tokens read from cache |
| `usage.prompt_tokens_details.cache_write_tokens` | Tokens written to cache |
| `usage.completion_tokens_details.reasoning_tokens` | Reasoning/thinking tokens |
| `usage.cost` | Total credits charged |
| `usage.is_byok` | Whether BYOK key was used |
| `usage.cost_details` | Granular cost breakdown |
| `usage.server_tool_use` | Web search request count |

### Generation Lookup

Retrieve historical generation data asynchronously:

```
GET /api/v1/generation?id={GENERATION_ID}
```

The `id` field from any chat completion response can be used to look up full details later.

### User Activity Analytics

```
GET /api/v1/analytics/user-activity
```

### User Tracking

Include `user` parameter in chat completion requests to track per-user usage:

```json
{
  "model": "openai/gpt-4o",
  "messages": [...],
  "user": "user_12345"
}
```

This enables:
- Activity page breakdown by user ID
- Programmatic access via `/generation` endpoint
- User-segmented CSV/PDF exports from the activity page

### Activity Export (Dashboard)

Available via the OpenRouter web dashboard at `openrouter.ai/activity`:

**Metrics tracked:**
- Spend (OpenRouter credits + estimated BYOK spend)
- Tokens (prompt + completion)
- Requests (including chatroom)

**Time periods:** 1 Hour, 1 Day, 1 Month, 1 Year

**Grouping:** By Model, API Key, or Creator (org member)

**Export formats:** CSV or PDF (summary or detailed)

Note: Reasoning tokens are included in completion tokens for billing.

---

## 6. API Key Management

### Two Types of Keys

| Type | Purpose | Can call `/chat/completions`? | Can call `/keys/*`? |
|------|---------|-------------------------------|---------------------|
| **Regular API Key** | Make inference requests | Yes | No |
| **Management API Key** | Manage keys programmatically | No | Yes |

### Key Properties

| Field | Type | Description |
|-------|------|-------------|
| `hash` | string | Unique key identifier (used in URLs) |
| `key` | string | The actual API key value (only shown on creation) |
| `name` | string | Display name |
| `label` | string | Label |
| `disabled` | boolean | Whether key is active |
| `limit` | number/null | Spending cap in USD |
| `limit_remaining` | number/null | Remaining credits in limit |
| `limit_reset` | string/null | `"daily"`, `"weekly"`, `"monthly"`, or null |
| `include_byok_in_limit` | boolean | Count BYOK usage toward limit |
| `usage` | number | Total OpenRouter credit consumption |
| `usage_daily` | number | Daily credit consumption |
| `usage_weekly` | number | Weekly credit consumption |
| `usage_monthly` | number | Monthly credit consumption |
| `byok_usage` | number | Total BYOK consumption |
| `byok_usage_daily` | number | Daily BYOK consumption |
| `byok_usage_weekly` | number | Weekly BYOK consumption |
| `byok_usage_monthly` | number | Monthly BYOK consumption |
| `created_at` | string | ISO 8601 timestamp |
| `updated_at` | string | ISO 8601 timestamp |
| `expires_at` | string/null | ISO 8601 expiration timestamp |
| `creator_user_id` | string | Creating user's ID |

### Create Key

```
POST /api/v1/keys
Authorization: Bearer <MANAGEMENT_KEY>
```

**Request Body:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | string | Yes | Key display name |
| `limit` | number/null | No | Spending cap (USD) |
| `limit_reset` | string/null | No | `"daily"`, `"weekly"`, `"monthly"`, or null |
| `include_byok_in_limit` | boolean | No | Include BYOK in limit |
| `expires_at` | string/null | No | ISO 8601 UTC expiration |

**Response (201):** `{ "key": "sk-or-...", "data": { ...key_object } }`

### List Keys

```
GET /api/v1/keys
Authorization: Bearer <MANAGEMENT_KEY>
```

### Get Key

```
GET /api/v1/keys/{hash}
Authorization: Bearer <MANAGEMENT_KEY>
```

### Update Key

```
PATCH /api/v1/keys/{hash}
Authorization: Bearer <MANAGEMENT_KEY>
```

**Request Body (all optional):**

| Field | Type | Description |
|-------|------|-------------|
| `name` | string | New display name |
| `disabled` | boolean | Enable/disable key |
| `limit` | number/null | New spending limit (USD) |
| `limit_reset` | string/null | New reset frequency |
| `include_byok_in_limit` | boolean | BYOK limit inclusion |

### Delete Key

```
DELETE /api/v1/keys/{hash}
Authorization: Bearer <MANAGEMENT_KEY>
```

### Get Current Key Info

```
GET /api/v1/key
Authorization: Bearer <ANY_API_KEY>
```

Returns: `limit`, `limit_remaining`, `limit_reset`, `usage`, `usage_daily`, `usage_weekly`, `usage_monthly`, `is_free_tier`

### Common Use Cases

- **SaaS applications:** Auto-create unique keys per customer
- **Key rotation:** Regularly rotate for security compliance
- **Usage monitoring:** Track per-key usage, auto-disable on limit breach

---

## 7. Provider Routing

### The `provider` Object

Include in chat completion requests to control routing:

```json
{
  "model": "openai/gpt-4o",
  "messages": [...],
  "provider": {
    "order": ["openai", "azure"],
    "allow_fallbacks": true,
    "require_parameters": false,
    "data_collection": "deny",
    "zdr": true,
    "only": ["openai", "azure"],
    "ignore": ["together-ai"],
    "quantizations": ["fp16", "bf16"],
    "sort": "price",
    "preferred_min_throughput": 50,
    "preferred_max_latency": 2.0,
    "max_price": { "prompt": 0.001, "completion": 0.002 }
  }
}
```

### Provider Object Fields

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `order` | string[] | - | Provider slugs to try in order |
| `allow_fallbacks` | boolean | true | Allow backup providers when primary unavailable |
| `require_parameters` | boolean | false | Only route to providers supporting ALL request params |
| `data_collection` | `"allow"` / `"deny"` | `"allow"` | Filter by data retention policy |
| `zdr` | boolean | - | Require Zero Data Retention endpoints only |
| `enforce_distillable_text` | boolean | - | Restrict to models allowing text distillation |
| `only` | string[] | - | Allowlist: only use these providers |
| `ignore` | string[] | - | Denylist: exclude these providers |
| `quantizations` | string[] | - | Required quantization levels |
| `sort` | string/object | - | Sort strategy for provider selection |
| `preferred_min_throughput` | number/object | - | Min tokens/sec threshold |
| `preferred_max_latency` | number/object | - | Max latency threshold (seconds) |
| `max_price` | object | - | Max acceptable price per token type |

### Sort Options

**Simple string:**
- `"price"` - Cheapest first
- `"throughput"` - Fastest token generation first
- `"latency"` - Lowest response time first

**Advanced object:**
```json
{
  "sort": {
    "by": "price" | "throughput" | "latency",
    "partition": "model" | "none"
  }
}
```

`partition: "none"` enables global sorting across fallback models.

### Model Slug Shortcuts

| Suffix | Equivalent |
|--------|------------|
| `:nitro` | `provider.sort = "throughput"` |
| `:floor` | `provider.sort = "price"` |
| `:free` | Free-tier variant |
| `:extended` | Extended context window |
| `:exacto` | Quality-first routing for tool calling |
| `:thinking` | Advanced reasoning enabled |
| `:online` | Real-time web search |

### Performance Thresholds

Both `preferred_min_throughput` and `preferred_max_latency` accept:

**Simple number:** Applies to p50 (median)

**Object with percentiles:**
```json
{
  "preferred_max_latency": {
    "p50": 1.0,
    "p75": 2.0,
    "p90": 5.0,
    "p99": 10.0
  }
}
```

Metrics calculated over rolling 5-minute windows. All specified cutoffs must be met. Endpoints not meeting thresholds remain available as fallbacks.

### Quantization Levels

Supported values: `int4`, `int8`, `fp4`, `fp6`, `fp8`, `fp16`, `bf16`, `fp32`, `unknown`

### Provider Slug Targeting

- Base slug (e.g., `"google-vertex"`) matches all regions/variants
- Full slug (e.g., `"google-vertex/us-east5"`) targets specific endpoint

### Default Load Balancing

When no sort is specified: prioritize stable providers, then weight by inverse square of price, with others as fallbacks.

---

## 8. Model Fallbacks

### Configuration

Use `models` array instead of `model` string:

```json
{
  "models": [
    "anthropic/claude-sonnet-4",
    "openai/gpt-4o",
    "google/gemini-2.5-pro"
  ],
  "messages": [...]
}
```

Models are tried in order. If the first fails, the next is attempted automatically.

### Trigger Conditions

- Context length validation failures
- Content moderation flags
- Rate limiting responses
- Provider downtime/unavailability
- Any error from the provider

### Behavior

- Sequential fallback through the list
- If last model fails, that error is returned
- Response `model` field indicates which model actually processed the request
- **Pricing:** Only the model that succeeded is charged

---

## 9. Rate Limiting

### Free Models (`:free` variants)

| Condition | Limit |
|-----------|-------|
| Per minute | ~20 requests/minute |
| Daily (< 10 credits purchased) | ~50 requests/day |
| Daily (>= 10 credits purchased) | ~1000 requests/day |

### Paid Models

Rate limits scale with credits remaining:
- ~1 request per credit per second up to surge limit
- Making additional accounts/keys does NOT bypass limits (governed globally)

### Checking Limits

```
GET /api/v1/key
```

Returns: `limit`, `limit_remaining`, `is_free_tier`, usage metrics.

### Error Codes

| Code | Meaning |
|------|---------|
| 402 | Insufficient credits (including negative balance) |
| 429 | Rate limit exceeded |

### DDoS Protection

Cloudflare protection blocks requests dramatically exceeding reasonable usage.

---

## 10. Guardrails (Organization Controls)

### What Guardrails Control

| Setting | Description |
|---------|-------------|
| **Budget Limits** | Spending cap (USD) with daily/weekly/monthly reset. Requests rejected at limit. |
| **Model Allowlist** | Restrict to specific models (empty = allow all) |
| **Provider Allowlist** | Restrict to specific providers (empty = allow all) |
| **Zero Data Retention** | Require ZDR-compatible providers for all requests |

### Assignment Levels

- **Member-level:** Baseline for all keys + chatroom usage
- **API key-level:** Granular control layered above member restrictions

### Enforcement Logic

- Provider/Model allowlists: **Intersection** (most restrictive wins when multiple guardrails apply)
- ZDR requirement: **OR logic** (enforced if any guardrail demands it)
- Budgets: Checked independently per user and per key; **lower limit wins**

### API Endpoints

Full CRUD plus bulk assignment operations (see endpoint map in Section 2).

---

## 11. Presets

### What Presets Store

- Provider routing preferences
- Model selection + fallbacks
- System prompts
- Generation parameters (temperature, top_p, etc.)
- Provider inclusion/exclusion rules

### Using Presets in API Calls

**Method 1 - As model:**
```json
{ "model": "@preset/email-copywriter" }
```

**Method 2 - Separate field:**
```json
{ "model": "openai/gpt-4o", "preset": "email-copywriter" }
```

**Method 3 - Combined:**
```json
{ "model": "openai/gpt-4o@preset/email-copywriter" }
```

### Key Features

- Organization members can access shared presets
- Version history with rollback support
- Request parameters are shallow-merged with preset configuration
- Always uses the latest preset version

---

## 12. Plugins

### Available Plugins

| Plugin ID | Purpose |
|-----------|---------|
| `context-compression` | Middle-out compression for long contexts |
| `web-search` | Real-time web search in responses |
| `response-healing` | Auto-repair malformed JSON responses |

### Usage

```json
{
  "plugins": [
    { "id": "context-compression" },
    { "id": "web-search" }
  ]
}
```

### Context Compression Details

- Uses "middle-out" truncation (LLMs attend less to middle content)
- Also handles Anthropic message count limits
- Prioritizes models with context >= 50% of total required tokens
- **Auto-enabled** for endpoints with <= 8,192 token context
- Disable with: `{ "id": "context-compression", "enabled": false }`

---

## 13. Models Endpoint - Response Schema

### GET /api/v1/models

Returns `{ "data": [...model_objects] }`

### Query Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `category` | string | Filter: `programming`, `roleplay`, `marketing`, `marketing/seo`, `technology`, `science`, `translation`, `legal`, `finance`, `health`, `trivia`, `academia` |
| `supported_parameters` | string | Filter by supported parameter name |
| `output_modalities` | string | Comma-separated: `text`, `image`, `audio`, `embeddings`, `all` |

### Model Object Fields

```json
{
  "id": "openai/gpt-4o",
  "canonical_slug": "openai/gpt-4o",
  "name": "GPT-4o",
  "created": 1700000000,
  "description": "...",
  "hugging_face_id": null,
  "knowledge_cutoff": "2024-10-01",
  "expiration_date": null,
  "context_length": 128000,
  "pricing": {
    "prompt": "0.0000025",
    "completion": "0.00001",
    "request": "0",
    "image": "0.003",
    "image_token": "0",
    "image_output": "0",
    "audio": "0",
    "audio_output": "0",
    "input_audio_cache": "0",
    "web_search": "0",
    "internal_reasoning": "0",
    "input_cache_read": "0",
    "input_cache_write": "0",
    "discount": 0
  },
  "architecture": {
    "tokenizer": "GPT",
    "instruct_type": "chatml",
    "modality": "text+image->text",
    "input_modalities": ["text", "image", "file"],
    "output_modalities": ["text"]
  },
  "top_provider": {
    "context_length": 128000,
    "max_completion_tokens": 16384,
    "is_moderated": true
  },
  "per_request_limits": {
    "prompt_tokens": null,
    "completion_tokens": null
  },
  "supported_parameters": [
    "temperature", "top_p", "top_k", "min_p", "top_a",
    "frequency_penalty", "presence_penalty", "repetition_penalty",
    "max_tokens", "logit_bias", "logprobs", "seed",
    "response_format", "tools", "tool_choice",
    "include_reasoning", "web_search_options"
  ],
  "default_parameters": {
    "temperature": 1.0,
    "top_p": 1.0,
    "top_k": null,
    "frequency_penalty": 0.0,
    "presence_penalty": 0.0,
    "repetition_penalty": null
  }
}
```

### GET /api/v1/models/user

Same response schema as `/models` but filtered by:
1. User provider preferences
2. Privacy settings
3. Guardrails
4. EU endpoint for EU-only routing

---

## 14. Prompt Caching

Supported across providers:
- **OpenAI** - Automatic caching of repeated prefixes
- **Anthropic** - Cache control markers
- **DeepSeek** - Automatic caching

Usage tokens reported in:
- `prompt_tokens_details.cached_tokens` (cache reads)
- `prompt_tokens_details.cache_write_tokens` (cache writes)

Pricing fields: `input_cache_read` and `input_cache_write` per model.

---

## 15. BYOK (Bring Your Own Keys)

Use your own provider API keys through OpenRouter:
- Attach provider keys in your OpenRouter account settings
- Requests still route through OpenRouter but use your provider key
- BYOK usage tracked separately (`byok_usage` fields on keys)
- `include_byok_in_limit` controls whether BYOK counts toward spending limits
- `usage.is_byok` flag in responses indicates BYOK usage

---

## 16. Observability Integrations (Broadcast)

OpenRouter can broadcast telemetry to 15+ platforms:

| Platform | Type |
|----------|------|
| Arize AI | ML Observability |
| Braintrust | AI Eval |
| ClickHouse | Analytics DB |
| Comet Opik | ML Tracking |
| Datadog | Monitoring |
| Grafana Cloud | Dashboards |
| Langfuse | LLM Observability |
| LangSmith | LLM Tracing |
| New Relic | APM |
| OpenTelemetry | Standard Telemetry |
| PostHog | Product Analytics |
| S3 | Object Storage |
| Sentry | Error Tracking |
| Snowflake | Data Warehouse |
| W&B Weave | ML Experiment Tracking |
| Webhook | Custom |

---

## 17. Error Handling

### Error Response Format

```json
{
  "error": {
    "code": 400,
    "message": "Description of the error",
    "metadata": {
      "provider_name": "...",
      "raw": "..."
    }
  }
}
```

### Common Error Codes

| Code | Meaning |
|------|---------|
| 400 | Bad request / invalid parameters |
| 401 | Missing or invalid API key |
| 402 | Insufficient credits |
| 404 | Model/resource not found |
| 429 | Rate limit exceeded |
| 500 | Server error |

### Zero Completion Insurance

OpenRouter does NOT charge for failed or empty responses.

---

## 18. Multimodal Capabilities

Supported input types (model-dependent):
- **Images** - Via `image_url` content parts
- **PDFs** - Via file content parts
- **Audio** - Audio input/output
- **Video** - Video input

Supported output types (model-dependent):
- **Text** - Standard text generation
- **Images** - Image generation
- **Audio** - Speech synthesis
- **Embeddings** - Vector embeddings

---

## 19. Auto-Routing Features

### Auto Router

Uses NotDiamond technology to automatically select the optimal model for each prompt. No manual model selection needed.

### Body Builder

Generates multiple parallel API requests via natural language input for concurrent model execution.

### Free Models Router

Automatically routes to free models without configuration.

---

## 20. Security Features

- **GitHub Secret Scanning** - Compromised keys trigger email notifications
- **Key Expiration** - Set `expires_at` on key creation
- **Key Disabling** - Instantly disable compromised keys
- **Management Key Separation** - Admin keys cannot make inference calls
- **Zero Data Retention** - Available via provider filtering
- **EU Data Residency** - Via `eu.openrouter.ai` base URL
