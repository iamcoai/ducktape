# Open-WebUI

Self-hosted AI chat UI gebouwd als Python (FastAPI) + SvelteKit monolith. **Het meest vergelijkbare project** met COCREATORS's architectuur, omdat beide **web-native** zijn (geen aparte CLI/daemon).

## Feitelijke info

- **GitHub**: https://github.com/open-webui/open-webui
- **Taal**: Python (backend) + SvelteKit (frontend)
- **License**: MIT
- **Install**: Docker, pip, of npm
- **Tagline**: "User-friendly AI Interface (Supports Ollama, OpenAI API, ...)"
- **Onderzoek**: shallow clone naar `/tmp/open-webui-research/` op 9 april 2026

## Architectuur

Monolithische FastAPI app met SvelteKit frontend:

```
┌─────────────────────────────────────┐
│  SvelteKit Frontend (Svelte)         │
│  - Chat UI                            │
│  - Admin Settings                     │
│  - Model Picker                       │
└──────────────┬──────────────────────┘
               │ HTTP API
               ▼
┌─────────────────────────────────────┐
│  FastAPI Backend (Python)            │
│                                       │
│  routers/                            │
│    auths.py                           │
│    openai.py    (1522 regels)        │
│    ollama.py    (1885 regels)        │
│    models.py    (608 regels)         │
│    pipelines.py (509 regels)         │
│    chats.py                           │
│    files.py                           │
│    knowledge.py                       │
│    memories.py                        │
│    ... etc                            │
│                                       │
│  models/                              │
│    Prisma-equivalent SQLAlchemy       │
│                                       │
│  utils/                               │
│    models.py  (462 regels)            │
│    payload.py                         │
│                                       │
│  config.py                            │
│    PersistentConfig pattern           │
└──────────────┬──────────────────────┘
               │
               ▼
┌─────────────────────────────────────┐
│  PostgreSQL (of SQLite)              │
│                                       │
│  Tables: users, chats, messages,    │
│          models, access_grants, ...  │
└─────────────────────────────────────┘
```

## Kern pattern: parallel arrays + urlIdx

In `config.py:1070-1088`:

```python
OLLAMA_BASE_URLS = PersistentConfig(...)  # List[str]
OLLAMA_API_CONFIGS = PersistentConfig(...)  # Dict[str, Dict]

OPENAI_API_BASE_URLS = PersistentConfig(...)  # List[str]
OPENAI_API_KEYS = PersistentConfig(...)  # List[str], parallel to URLs
OPENAI_API_CONFIGS = PersistentConfig(...)  # Dict[str, Dict]
```

**Pattern**: meerdere URLs per provider. `OPENAI_API_BASE_URLS[0]` paart met `OPENAI_API_KEYS[0]`. `urlIdx` is de integer pointer.

Per URL kan extra config:
```python
OPENAI_API_CONFIGS = {
  '0': {
    'enable': True,
    'auth_type': 'bearer',
    'model_ids': ['gpt-4', 'gpt-4-turbo'],
    'prefix_id': 'openai',
    'connection_type': 'external',
    'headers': { 'X-Custom': 'value' }
  },
  '1': {
    'enable': True,
    'auth_type': 'azure_ad',
    'api_version': '2024-02-01',
    'prefix_id': 'azure'
  }
}
```

**Verschil met COCREATORS**: COCREATORS gebruikt `ProviderConnection[]` (DB rijen) voor multi-credential. Open-WebUI gebruikt arrays in PersistentConfig. Beide werken, de OWU aanpak is simpeler (geen aparte table), maar minder queryable.

## Request routing (regel 1026-1190 in `openai.py`)

```python
@router.post("/api/chat/completions")
async def chat_completions(form_data, request, user):
    model_id = form_data.get('model')
    
    # 1. Resolve custom model wrapping
    model_info = Models.get_model_by_id(model_id)
    if model_info and model_info.base_model_id:
        payload['model'] = model_info.base_model_id
    
    # 2. Access control
    if user.role == 'user':
        if not AccessGrants.has_access(...):
            raise HTTPException(403)
    
    # 3. Resolve urlIdx via in-memory cache
    models = request.app.state.OPENAI_MODELS
    if not models or model_id not in models:
        await get_all_models(request, user=user)  # Refresh cache
    
    model = models.get(model_id)
    idx = model['urlIdx']  # THE KEY
    
    # 4. Get credentials for this urlIdx
    api_config = request.app.state.config.OPENAI_API_CONFIGS.get(str(idx), {})
    url = request.app.state.config.OPENAI_API_BASE_URLS[idx]
    key = request.app.state.config.OPENAI_API_KEYS[idx]
    
    # 5. Apply model params + system prompt
    if model_info and model_info.params:
        params = model_info.params.model_dump()
        payload = apply_model_params_to_body_openai(params, payload)
    
    # 6. Provider-specific logic
    if api_config.get('azure', False):
        request_url, payload = convert_to_azure_payload(url, payload, ...)
        headers['api-key'] = key
    else:
        request_url = f'{url}/chat/completions'
    
    # 7. Send + stream
    r = await session.request('POST', request_url, ...)
    return StreamingResponse(r)
```

## Runtime model discovery

In `openai.py:478-543`:

```python
@cached(ttl=300)  # 5 min
async def get_all_models(request: Request, user: UserModel):
    # Parallel fetch van elke OPENAI_API_BASE_URLS[idx]
    tasks = [
        fetch(f'{url}/models', headers={'Authorization': f'Bearer {key}'})
        for url, key in zip(OPENAI_API_BASE_URLS, OPENAI_API_KEYS)
    ]
    results = await asyncio.gather(*tasks)
    
    # Merge in dict met urlIdx tag
    models = {}
    for idx, result in enumerate(results):
        for model in result['data']:
            models[model['id']] = { **model, 'urlIdx': idx }
    
    # Cache in app.state
    request.app.state.OPENAI_MODELS = models
    return models
```

**Dit is runtime discovery voor alle providers**, niet alleen OpenRouter. Elke provider met een `/models` endpoint wordt automatisch gesyncd.

**COCREATORS heeft dit alleen voor OpenRouter**. Breuklijn #6.

## Base model wrapping

In `models/models.py:66-99`:

```python
class Model(Base):
    id = Column(String, primary_key=True)
    user_id = Column(String)
    base_model_id = Column(String, nullable=True)  # ← key field
    name = Column(String)
    params = Column(JSON)  # { temperature, system, ... }
    meta = Column(JSON)    # { tags, description, capabilities }
    is_active = Column(Boolean)
```

**Pattern**: "Custom" modellen wrappen een "base" model met fixed parameters:

```sql
INSERT INTO model (id, base_model_id, name, params) VALUES (
  'gpt4-strict',
  'gpt-4',
  'GPT-4 Strict',
  '{"temperature": 0, "system": "You are a strict code reviewer"}'
)
```

Bij routing (regel 1030-1035):
```python
if model_info and model_info.base_model_id:
    payload['model'] = model_info.base_model_id  # Use real model
    # Apply model_info.params to request
```

**Voordelen**:
- Users in UI zien "GPT-4 Strict" als apart model
- Onder water: gewoon gpt-4 met fixed temperature + system
- Geen code duplication per variant
- Easy to add new variants via UI (no code push)

**COCREATORS equivalent**: Agent met systemPrompt + temperature + model — vergelijkbaar pattern, maar alleen voor agents, niet voor chat models. Admin kan geen custom chat model wrappen zonder een Agent aan te maken.

## Access control (`routers/models.py:88-109`)

```python
# Efficient batch access check
def get_models(user):
    models = Models.get_all()
    model_ids = [m.id for m in models]
    
    # One query voor alle grants
    accessible = AccessGrants.get_accessible_resource_ids(
        user_id=user.id,
        resource_type='model',
        resource_ids=model_ids,
        permission='read',
        db=db
    )
    
    return [m for m in models if m.id in accessible or m.user_id == user.id]
```

**Pattern**: batch fetch grants, in-memory filter. O(n) niet O(n²).

**COCREATORS heeft AccessGrant model** maar gebruikt het niet op deze manier voor model access. Meer granulariteit mogelijk.

## PersistentConfig pattern

In `config.py:167-215`:

```python
class PersistentConfig:
    def __init__(self, env_var, db_path, default):
        self.env_var = env_var
        self.db_path = db_path  # "openrouter.api_key" e.g.
        self.default = default
        self._cached_value = None
    
    @property
    def value(self):
        if self._cached_value is not None:
            return self._cached_value
        
        # Try DB
        from db import get_config
        db_value = get_config(self.db_path)
        if db_value is not None:
            self._cached_value = db_value
            return db_value
        
        # Fall back to env var
        env_value = os.environ.get(self.env_var)
        if env_value is not None:
            self._cached_value = env_value
            return env_value
        
        # Default
        return self.default
    
    def update(self, new_value):
        # Update DB + cache
        set_config(self.db_path, new_value)
        self._cached_value = new_value
```

**Cascade**: DB → env var → default.

**Gebruik**:
```python
OPENAI_API_BASE_URLS = PersistentConfig(
  'OPENAI_API_BASE_URLS',      # env var name
  'openai.api_base_urls',       # DB path
  ['https://api.openai.com/v1']  # default
)

# Gebruik: request.app.state.config.OPENAI_API_BASE_URLS.value
```

**COCREATORS equivalent**: AppSettings Prisma table heeft een soortgelijk pattern maar minder generic. Elke key moet expliciet worden gelezen via `prisma.appSettings.findUnique({ where: { key } })`. Geen automatic env var fallback.

## Pipelines systeem (`routers/pipelines.py`)

Open-WebUI's extensibility mechanism. Een **pipeline** is een externe Python proces dat HTTP endpoints biedt:

```python
# pipelines.py:88-95
async def call_pipeline(pipeline_url, messages, user):
    response = await fetch(
        f'{pipeline_url}/v1/chat/completions',
        json={ 'messages': messages, 'user': user }
    )
    return response
```

**Pipelines** zijn apart Python scripts die:
1. Hun eigen server runnen (port 9099 default)
2. OpenAI-compatible API exposen
3. Admin registreert de pipeline in Open-WebUI
4. User kan "pipeline" als model kiezen

**Use cases**: custom RAG, custom agents, code execution, etc.

**Nadeel**: HTTP-based, meer overhead dan native integration. Debug lastiger.

**COCREATORS equivalent**: MCP servers (Model Context Protocol). Vergelijkbare extensibility pattern maar via stdio/websocket in plaats van pure HTTP.

## Add provider workflow

**Optie A: Admin UI** (zero code changes)
1. Admin → Settings → Connections → "Add Provider"
2. Voert base URL in, API key
3. Server test `/v1/models`
4. Discovered modellen verschijnen
5. **Klaar**

**Optie B: Environment variables**
```bash
export OPENAI_API_BASE_URLS="https://api.openai.com/v1;https://api.mistral.ai/v1"
export OPENAI_API_KEYS="sk-openai;sk-mistral"
```
Restart server → discoverd.

**Optie C: Custom model wrapping**
POST `/models/create` met `{ id: 'mistral-custom', base_model_id: 'mistral-large', params: {...} }`.

**Geen plugin SDK** (zoals OpenClaw), maar de parallel arrays pattern + custom model wrapping zijn flexibel genoeg voor de meeste use cases.

## Vergelijking met COCREATORS

| Pattern | Open-WebUI | COCREATORS |
|---|---|---|
| **Architectuur** | Monolith (FastAPI + Svelte) | Web + aparte daemon |
| **Provider data** | Parallel arrays in PersistentConfig | Prisma `ProviderConnection` table |
| **Multi-URL per provider** | ✅ Via arrays | ⚠️ Via meerdere ProviderConnection rijen (andere mental model) |
| **Runtime model discovery** | ✅ Alle providers | ⚠️ Alleen OpenRouter |
| **Custom model wrapping** | ✅ `base_model_id` | ⚠️ Alleen via Agent (niet in chat selector) |
| **Access control** | ✅ AccessGrants batch query | ⚠️ Via aiModelAllowlist comma-separated |
| **Per-user budget/limits** | ❌ | ✅ |
| **Extensibility** | Pipelines (HTTP) | MCP servers |
| **Encryption** | ⚠️ Plain in DB | ✅ AES-256-GCM |
| **Audit trail** | ❌ | ⚠️ Beperkt |

**Wat COCREATORS beter heeft**: encryption, per-user budget, richere guardrails.
**Wat Open-WebUI beter heeft**: runtime discovery, base_model_id, parallel arrays, local models first-class.

## Wat we kunnen stelen

### 1. Runtime model discovery voor directe providers

Generalize `/api/admin/openrouter/models/route.ts` naar:

```typescript
// lib/providers/discovery.ts
export async function discoverProviderModels(providerId: string) {
  const provider = getProvider(providerId)
  const credentials = await resolveProviderCredentialOrder('system', providerId)
  if (credentials.length === 0) return []
  
  const endpoint = `${provider.baseUrl}/models`
  const res = await fetch(endpoint, {
    headers: { Authorization: `Bearer ${decrypted.apiKey}` }
  })
  
  // Parse per apiType
  return parseModelList(provider.apiType, await res.json())
}
```

Gecachd met TTL, aangeroepen vanuit admin UI.

### 2. Base model wrapping pattern

Voeg toe aan Agent schema (of nieuw "CustomModel" model):

```prisma
model Agent {
  // ...
  baseModelId String?  // Nieuwe veld
  // ...
}
```

Bij chat: als `baseModelId` gezet, gebruik dat als echte model call en pas Agent's `systemPrompt` + `temperature` toe.

### 3. Multi-URL per provider via metadata

We hebben al `ProviderConnection.metadata` JSON met `baseUrl` support. Kunnen dit uitbreiden met load balancing tussen meerdere connections met dezelfde provider maar verschillende URL.

### 4. Access control via AccessGrants (we hebben al het model)

```typescript
// Gebruik het bestaande AccessGrant model
const accessible = await prisma.accessGrant.findMany({
  where: {
    resourceType: 'model',
    resourceId: { in: modelIds },
    OR: [
      { principalType: 'user', principalId: userId },
      { principalType: 'role', principalId: user.role }
    ]
  }
})
```

## Wat we NIET moeten stelen

- **Pipelines systeem** — we hebben MCP die rijker is
- **Python stack** — we zijn TypeScript-native
- **Plain-text secrets in DB** — we hebben AES-256-GCM
- **Parallel arrays in code** — onze DB table is beter queryable

## Bronnen gelezen

- `/tmp/open-webui-research/backend/open_webui/routers/openai.py` (1522 regels)
- `/tmp/open-webui-research/backend/open_webui/routers/ollama.py` (1885 regels)
- `/tmp/open-webui-research/backend/open_webui/routers/models.py` (608 regels)
- `/tmp/open-webui-research/backend/open_webui/routers/pipelines.py` (509 regels)
- `/tmp/open-webui-research/backend/open_webui/utils/models.py` (462 regels)
- `/tmp/open-webui-research/backend/open_webui/config.py` (relevant sections)

## Conclusie voor COCREATORS

Open-WebUI is **de beste architecturale match** voor COCREATORS omdat beide web-native zijn. Veel patterns kunnen 1:1 naar TypeScript geport worden. Vooral:

1. **Runtime discovery voor alle providers** (niet alleen OpenRouter)
2. **Base model wrapping** in de chat selector UI
3. **`PersistentConfig` pattern** voor env-backed settings

Dit zijn middelgrote ingrepen maar **niet structureel** — ze passen bovenop de huidige architectuur zonder grote refactor.
