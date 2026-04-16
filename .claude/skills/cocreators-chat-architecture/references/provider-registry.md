# Provider Registry — Complete List

All providers from `app/src/lib/providers/registry.ts`, ported from OpenClaw's extensions.

## Recommended
| ID | Name | Auth | Base URL | API Type | Models |
|----|------|------|----------|----------|--------|
| `openai` | OpenAI | oauth, api-key | chatgpt.com/backend-api (OAuth) or api.openai.com/v1 (API key) | openai-completions | gpt-4o, gpt-4o-mini, gpt-4.1, gpt-4.1-mini, gpt-4.1-nano, o3, o3-mini, o4-mini |
| `anthropic` | Anthropic | api-key | api.anthropic.com | anthropic-messages | claude-opus-4, claude-sonnet-4, claude-haiku-3.5 |
| `google` | Google | oauth, api-key | generativelanguage.googleapis.com/v1beta | google-generative-ai | gemini-2.5-pro, gemini-2.5-flash, gemini-2.0-flash |

## Popular
| ID | Name | Auth | Base URL | API Type | Models |
|----|------|------|----------|----------|--------|
| `deepseek` | DeepSeek | api-key | api.deepseek.com | openai-completions | deepseek-chat, deepseek-reasoner |
| `mistral` | Mistral | api-key | api.mistral.ai/v1 | openai-completions | codestral, devstral-medium, magistral-small, mistral-large, mistral-medium, mistral-small, pixtral-large |
| `xai` | xAI / Grok | api-key | api.x.ai/v1 | openai-responses | grok-3, grok-3-fast, grok-3-mini, grok-4, grok-4-fast |
| `together` | Together | api-key | api.together.xyz/v1 | openai-completions | Llama 3.3/4, DeepSeek V3.1/R1, Kimi K2.5 |

## Gateway
| ID | Name | Auth | Base URL | API Type | Models |
|----|------|------|----------|----------|--------|
| `openrouter` | OpenRouter | api-key | openrouter.ai/api/v1 | openai-completions | Dynamic discovery (200+ models) |

## More
| ID | Name | Auth | Base URL |
|----|------|------|----------|
| `moonshot` | Moonshot / Kimi | api-key | api.moonshot.ai/v1 |
| `moonshot-cn` | Moonshot CN | api-key | api.moonshot.cn/v1 |
| `huggingface` | HuggingFace | api-key | api-inference.huggingface.co/v1 |
| `venice` | Venice AI | api-key | api.venice.ai/api/v1 |

## Custom
| ID | Name | Auth | Base URL |
|----|------|------|----------|
| `custom-openai` | Custom (OpenAI-compatible) | api-key | user-provided |
| `custom-anthropic` | Custom (Anthropic-compatible) | api-key | user-provided |

## Key Insight: OpenAI-Compatible Providers
Most providers (DeepSeek, Mistral, xAI, Together, Moonshot, HuggingFace, Venice) use the OpenAI-compatible API. They all work via `createOpenAI({ apiKey, baseURL: provider.baseUrl })` from `@ai-sdk/openai`. Only the `baseURL` differs.

## OpenAI OAuth vs API Key — Two Different Endpoints
- **OAuth token** (from `loginOpenAICodex`): JWT that works on `chatgpt.com/backend-api` only. Uses pi-ai `streamSimple` with `api: "openai-codex-responses"`.
- **API key** (`sk-...`): Works on `api.openai.com/v1`. Uses Vercel AI SDK `createOpenAI`.

This dual-path is the single most important thing to understand about OpenAI in COCREATORS.
