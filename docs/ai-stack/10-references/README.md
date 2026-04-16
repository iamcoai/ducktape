# External References

Externe projecten die relevant zijn voor COCREATORS's AI stack — voor inspiratie, vergelijking, of als steal-first bronnen.

## Waarom deze vergelijkingen

Bij de AI agnostic audit (9 april 2026) zijn OpenClaw en Open-WebUI geanalyseerd omdat ze beide succesvolle **model-agnostic** implementaties zijn met verschillende architectuurkeuzes. De vraag was: wat kunnen we stelen om COCREATORS's gaps te vullen?

## De drie referenties

| Reference | Type | Link naar doc |
|---|---|---|
| **OpenClaw** | Node.js CLI met gateway daemon + plugin SDK | `openclaw.md` |
| **Open-WebUI** | Python FastAPI + Svelte web app | `openwebui.md` |
| **pi-framework** | NPM packages voor agent runtime | `pi-framework.md` |

## Vergelijking matrix

| Aspect | COCREATORS | OpenClaw | Open-WebUI | pi-framework |
|---|---|---|---|---|
| **Taal** | TypeScript (Next.js) | TypeScript (Node CLI) | Python (FastAPI) + Svelte | TypeScript (NPM lib) |
| **Architectuur** | Web app + aparte daemon | CLI + gateway daemon | Monolith web app | Library (embedded) |
| **Providers** | 14 in registry | 40+ via plugin SDK | Onbeperkt via parallel arrays | Via pi-ai transport layer |
| **Plugin SDK** | ❌ | ✅ 23 hooks | ⚠️ Python HTTP pipelines | ❌ |
| **Self-hosted** | ❌ | ✅ Ollama first-class | ✅ Ollama first-class | ⚠️ via custom transport |
| **License** | Private | MIT | MIT | MIT |
| **Installatie** | git clone + installer.sh | `brew install` of `npm install -g` | Docker / pip | `npm install @mariozechner/pi-*` |
| **Admin UI** | Next.js web (1891 regels) | ❌ CLI only | Svelte web | ❌ |

## Hoe COCREATORS zich verhoudt

**COCREATORS is een hybride**:
- **Web architecture** zoals Open-WebUI (Next.js + DB + UI)
- **CLI + daemon layer** zoals OpenClaw (cocreatie-cli + server.js)
- **Pi-ai integration** uit pi-framework (Codex OAuth pad)

Dit hybride maakt het **het beste van beide werelden** in theorie, maar **het slechtste van beide werelden** in praktijk omdat de integratie niet compleet is:
- Daemon is niet geïntegreerd met web provider routing
- Pi-ai wordt dubbel gebruikt (adapter + daemon)
- Plugin SDK pattern is niet overgenomen
- Self-hosted providers ontbreken

## Wat we kunnen stelen

Zie de individuele docs voor details, maar samengevat:

**Van OpenClaw**:
- Auth profiles pattern (al gedaan — `auth-profiles.ts` is 1:1 geport)
- Plugin SDK concept (niet gedaan — grote refactor nodig)
- `doctor` command voor health checks
- `models` subcommands (list, set, scan, auth, fallbacks)
- Session stickiness voor provider cache warming
- Billing vs rate-limit cooldown differentiatie
- Local model support patterns

**Van Open-WebUI**:
- Parallel arrays + urlIdx pattern voor multi-URL providers
- Runtime model discovery voor direct providers (per `/v1/models` fetch)
- `base_model_id` wrapping voor custom models
- `PersistentConfig` pattern voor DB-backed env vars
- In-memory provider cache met TTL
- AccessGrants DB-driven RBAC (we hebben dit al)

**Van pi-framework**:
- `pi-agent-core` als upstream agent runtime library
- Upstream updates van pi-ai voor Codex OAuth
- Zien wat `pi-coding-agent` en `pi-tui` bieden voor toekomstige CLI use

## Wat we niet moeten stelen

- **Niet Open-WebUI's Python pipelines** — wij zijn TypeScript-native
- **Niet OpenClaw's daemon-first architectuur** — wij zijn web-first
- **Niet pi-tui's terminal UI** — wij zijn browser-first

## Evolutie na deze docs

Deze vergelijkingen zijn een **snapshot van 9 april 2026**. De externe projecten evolueren:
- OpenClaw updates weekly (209 versies op npm voor pi-agent-core)
- Open-WebUI updates dagelijks
- pi-framework updates meerdere keren per dag

Houd deze docs up-to-date als je nieuwe patterns wilt beoordelen. De aanbevelingen kunnen verouderen.

## Cross-references

- Individuele reference docs: `openclaw.md`, `openwebui.md`, `pi-framework.md`
- Audit findings die deze vergelijkingen gebruikten: `../09-audit/ai-agnostic-score.md`
- Target state die dingen uit deze refs leent: `../11-vision/`
