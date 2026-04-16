# Onboarding Journey — van curl install tot eerste AI antwoord

Het complete pad dat een nieuwe COCREATORS user doorloopt, van infrastructuur setup tot eerste chat message. Dit combineert de installer flow + /setup + smart onboarding wizard.

## Full journey

```
┌──────────────────────────────────────────────────────────────────────┐
│   User heeft lege Mac Mini / VPS / server                             │
└───────────────────────┬──────────────────────────────────────────────┘
                        │
                        │ [0] Git clone (handmatig of via curl script)
                        │     git clone https://github.com/.../cocreators
                        │
                        │     (npm install in cocreatie-cli/ NIET automatic
                        │      voor de daemon — gap in installer)
                        │
                        │     npm link cocreatie-cli  (handmatig)
                        │
                        ▼
┌──────────────────────────────────────────────────────────────────────┐
│   $ cocreatie /installeer                                             │
│                                                                        │
│   installer.sh 8 stappen:                                             │
│                                                                        │
│   [1/8] Prerequisites                                                  │
│         check node, npm, pm2                                          │
│         auto-install pm2 als missing                                  │
│                                                                        │
│   [2/8] Dependencies                                                   │
│         cd app/ && npm install                                        │
│         (~1-5 min)                                                    │
│                                                                        │
│   [3/8] Playwright                                                     │
│         npx playwright install chromium (~150 MB)                     │
│                                                                        │
│   [4/8] Environment                                                    │
│         Genereer .env:                                                │
│           NEXTAUTH_SECRET = random 32-byte hex                        │
│           NEXTAUTH_URL = http://localhost:3000                        │
│           NEXT_PUBLIC_APP_URL = http://localhost:3000                 │
│           AUTH_TRUST_HOST = true                                      │
│                                                                        │
│   [5/8] Database                                                       │
│         npx prisma db push  (creëert SQLite dev.db)                   │
│         npx prisma generate                                           │
│                                                                        │
│   [6/8] Build                                                          │
│         npm run build                                                 │
│         (~30-60 sec, Next.js production build)                        │
│                                                                        │
│   [7/8] PM2 Start                                                      │
│         pm2 start ecosystem.config.js --only cocreators-web              │
│         pm2 start ecosystem.config.js --only cocreatie-daemon         │
│         pm2 save                                                      │
│                                                                        │
│   [8/8] Launch                                                         │
│         Wait for http://localhost:3000/login (max 60s)                │
│         open http://localhost:3000/setup (macOS only)                 │
└───────────────────────┬──────────────────────────────────────────────┘
                        │
                        │ Browser opens /setup
                        ▼
┌──────────────────────────────────────────────────────────────────────┐
│   Browser: http://localhost:3000/setup                                │
│                                                                        │
│   setup/page.tsx state machine — 5 stappen                            │
│                                                                        │
│   ┌──────────────────────────────────────────────────────┐            │
│   │ [Stap 1] account                                      │            │
│   │                                                       │            │
│   │  User vult in:                                        │            │
│   │   - Name                                              │            │
│   │   - Email                                             │            │
│   │   - Password                                          │            │
│   │                                                       │            │
│   │  POST /api/auth/setup                                 │            │
│   │   → Create User met role: 'ADMIN'                     │            │
│   │   → Auto signIn via NextAuth                          │            │
│   │                                                       │            │
│   │  step = 'provider'                                    │            │
│   └──────────────┬───────────────────────────────────────┘            │
│                  │                                                     │
│                  ▼                                                     │
│   ┌──────────────────────────────────────────────────────┐            │
│   │ [Stap 2] provider                                     │            │
│   │                                                       │            │
│   │  Shows 3 recommended providers:                       │            │
│   │   - OpenAI (OAuth / API key)                          │            │
│   │   - Anthropic (API key)                               │            │
│   │   - Google (OAuth / API key)                          │            │
│   │                                                       │            │
│   │  "Meer providers" → 11 extra (DeepSeek, Mistral,...)  │            │
│   │                                                       │            │
│   │  User kiest OpenAI OAuth:                             │            │
│   │   → Redirect /api/auth/provider/openai/authorize      │            │
│   │   → Redirect auth.openai.com                          │            │
│   │   → User logs in, approves                            │            │
│   │   → Redirect callback met code                        │            │
│   │   → Trade code voor tokens                            │            │
│   │   → Upsert ProviderConnection met encrypted tokens    │            │
│   │   → Redirect /setup?status=success&provider=openai    │            │
│   │                                                       │            │
│   │  Connected providers list updated                     │            │
│   │                                                       │            │
│   │  User klikt "Verdergaan" → step = 'team'              │            │
│   └──────────────┬───────────────────────────────────────┘            │
│                  │                                                     │
│                  ▼                                                     │
│   ┌──────────────────────────────────────────────────────┐            │
│   │ [Stap 3] team (optioneel)                             │            │
│   │                                                       │            │
│   │  OpenRouter team key input                            │            │
│   │   → Optioneel, kan overgeslagen                       │            │
│   │                                                       │            │
│   │  POST /api/admin/openrouter/key (als ingevuld)        │            │
│   │   → encrypt + save to AppSettings                     │            │
│   │                                                       │            │
│   │  step = 'scrape'                                      │            │
│   └──────────────┬───────────────────────────────────────┘            │
│                  │                                                     │
│                  ▼                                                     │
│   ┌──────────────────────────────────────────────────────┐            │
│   │ [Stap 4] scrape                                       │            │
│   │                                                       │            │
│   │  User input: website URL                              │            │
│   │                                                       │            │
│   │  OR: "Geen website" → StepManualInput (handmatig)     │            │
│   │                                                       │            │
│   │  Rendered: OnboardingWizard component                 │            │
│   └──────────────┬───────────────────────────────────────┘            │
└──────────────────┼────────────────────────────────────────────────────┘
                   │
                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│   Smart Onboarding Wizard (11 step components)                        │
│                                                                        │
│   ┌──────────────────────────────────────────────────┐                │
│   │ StepUrlInput                                      │                │
│   │  User: "https://mijnbedrijf.nl"                  │                │
│   └──────────────┬───────────────────────────────────┘                │
│                  │                                                     │
│                  ▼                                                     │
│   ┌──────────────────────────────────────────────────┐                │
│   │ StepCrawlProgress                                │                │
│   │                                                   │                │
│   │  POST /api/admin/crawl → SSE stream              │                │
│   │  Playwright deep crawl                            │                │
│   │                                                   │                │
│   │  Events:                                          │                │
│   │   data: {"type":"phase","progress":10}            │                │
│   │   data: {"type":"page-done","title":"Home"}       │                │
│   │   data: {"type":"page-done","title":"Over ons"}   │                │
│   │   ...                                              │                │
│   │   data: {"type":"complete","pages":[...]}         │                │
│   │                                                   │                │
│   │  ~5-15 minuten, ~30-50 pagina's                   │                │
│   └──────────────┬───────────────────────────────────┘                │
│                  │                                                     │
│                  ▼                                                     │
│   ┌──────────────────────────────────────────────────┐                │
│   │ StepAnalysis                                      │                │
│   │                                                   │                │
│   │  POST /api/onboarding/analyze                     │                │
│   │  Body: { pages: [...] }                           │                │
│   │                                                   │                │
│   │  Backend LLM call via getModelForUser()           │                │
│   │  Gebruikt de net verbonden provider (OpenAI)      │                │
│   │                                                   │                │
│   │  Extract:                                          │                │
│   │   - companyName                                    │                │
│   │   - industry → match met 25 branch templates     │                │
│   │   - services                                       │                │
│   │   - targetAudience                                 │                │
│   │   - toneOfVoice                                    │                │
│   │   - coreValues                                     │                │
│   └──────────────┬───────────────────────────────────┘                │
│                  │                                                     │
│                  ▼                                                     │
│   ┌──────────────────────────────────────────────────┐                │
│   │ StepBusinessProfile                               │                │
│   │                                                   │                │
│   │  Form met alle extracted velden                   │                │
│   │  User kan bewerken                                │                │
│   │  Bewaard in Zustand onboarding-store              │                │
│   └──────────────┬───────────────────────────────────┘                │
│                  │                                                     │
│                  ▼                                                     │
│   ┌──────────────────────────────────────────────────┐                │
│   │ StepBrandReview                                   │                │
│   │  Primary + secondary color pickers                │                │
│   │  Logo upload                                      │                │
│   │  Tone of voice textarea                          │                │
│   └──────────────┬───────────────────────────────────┘                │
│                  │                                                     │
│                  ▼                                                     │
│   ┌──────────────────────────────────────────────────┐                │
│   │ StepKnowledgeReview                               │                │
│   │                                                   │                │
│   │  Preview lijst:                                   │                │
│   │   - 8 universele platform docs                    │                │
│   │   - 3-5 branche-specifieke docs (uit branch       │                │
│   │     templates)                                     │                │
│   │   - X AI-gegenereerde custom docs (mission,       │                │
│   │     values, USPs)                                  │                │
│   │                                                   │                │
│   │  Recommended agents lijst met checkboxes:         │                │
│   │   - 4 universele (CEO, Marketing, Sales, Ops)    │                │
│   │   - 2-3 branche-specifieke                        │                │
│   │                                                   │                │
│   │  User kan uncheck'en welke niet nodig            │                │
│   └──────────────┬───────────────────────────────────┘                │
│                  │                                                     │
│                  ▼                                                     │
│   ┌──────────────────────────────────────────────────┐                │
│   │ StepConfirmCreate                                 │                │
│   │                                                   │                │
│   │  Summary: "X docs, Y agents, Z projects"          │                │
│   │  "Doorgaan?"                                      │                │
│   └──────────────┬───────────────────────────────────┘                │
│                  │                                                     │
│                  ▼                                                     │
│   ┌──────────────────────────────────────────────────┐                │
│   │ StepGenerating                                    │                │
│   │                                                   │                │
│   │  POST /api/onboarding/generate                    │                │
│   │                                                   │                │
│   │  Server-side:                                     │                │
│   │   1. Create BrandConfig rij                       │                │
│   │   2. Create knowledge folders                      │                │
│   │   3. Insert KnowledgeFile rijen (8+3+dynamic)     │                │
│   │   4. processDocument() per file (metadata)        │                │
│   │   5. Create Agent rijen (universele + branch)    │                │
│   │   6. Create default Project met Kanban board     │                │
│   │                                                   │                │
│   │  Progress SSE events                              │                │
│   └──────────────┬───────────────────────────────────┘                │
│                  │                                                     │
│                  ▼                                                     │
│   ┌──────────────────────────────────────────────────┐                │
│   │ StepFirstAction                                   │                │
│   │                                                   │                │
│   │  "Klaar! Hier is een suggested eerste actie:"     │                │
│   │                                                   │                │
│   │  - Verken de kennisbank                           │                │
│   │  - Start je eerste agent                          │                │
│   │  - Maak een project aan                           │                │
│   │                                                   │                │
│   │  [ Naar dashboard → ]                             │                │
│   └──────────────┬───────────────────────────────────┘                │
└──────────────────┼────────────────────────────────────────────────────┘
                   │
                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│   setup/page.tsx: step = 'complete'                                   │
│                                                                        │
│   Success screen: "COCREATORS is klaar"                                  │
│                                                                        │
│   [ Naar dashboard → ]                                                │
└───────────────────────┬──────────────────────────────────────────────┘
                        │
                        │ Redirect naar /dashboard
                        ▼
┌──────────────────────────────────────────────────────────────────────┐
│   Browser: http://localhost:3000/dashboard                            │
│                                                                        │
│   User ziet:                                                           │
│    - Platform overzicht                                                │
│    - Kennisbank met 8+3+dynamic docs                                   │
│    - Agents in org chart                                               │
│    - Default project                                                   │
│    - Chat widget rechtsboven                                           │
└───────────────────────┬──────────────────────────────────────────────┘
                        │
                        │ User klikt chat widget
                        ▼
┌──────────────────────────────────────────────────────────────────────┐
│   Browser: /chat (nieuwe chat sessie)                                 │
│                                                                        │
│   User typt: "Hoi, wie ben jij?"                                       │
│                                                                        │
│   POST /api/chat/[id]/stream                                           │
│    → getModelForUser() returns OpenAI model via OAuth                  │
│    → checkGuardrails() — no allowlist set, alle models allowed         │
│    → streamCodexResponse() (OAuth pad detected)                        │
│    → pi-ai streamSimple naar chatgpt.com/backend-api                   │
│    → gpt-5.4 (via CODEX_MODEL_MAP)                                     │
│    → stream chunks terug                                               │
│                                                                        │
│   User ziet AI antwoord incrementeel verschijnen in de chat            │
│                                                                        │
│   DONE — eerste AI interactie compleet                                │
└──────────────────────────────────────────────────────────────────────┘
```

## Total time breakdown

| Fase | Estimate |
|---|---|
| Git clone | 30-60 sec |
| `cocreatie /installeer` totaal | 5-10 min |
| [1] Prerequisites | 5 sec |
| [2] npm install | 1-5 min (eerste keer) |
| [3] Playwright chromium | 30-60 sec (150 MB download) |
| [4] env setup | 1 sec |
| [5] prisma db push | 3-5 sec |
| [6] next build | 30-60 sec |
| [7] pm2 start | 5-10 sec |
| [8] wait for server | 5-20 sec |
| Browser opens /setup | 1 sec |
| /setup account step | 30 sec (user invult) |
| /setup provider OAuth flow | 30-60 sec (OAuth redirect) |
| /setup team step | 30 sec (optional) |
| Playwright deep crawl | 5-15 min |
| LLM analyse | 30-60 sec |
| Business profile review | 1-2 min (user bewerkt) |
| Brand review | 1 min |
| Knowledge review | 1-2 min |
| Confirm + Generate | 1-2 min (server processing) |
| First action | 30 sec |
| Navigate to /dashboard | 1 sec |
| First AI call | 10-30 sec |
| **Totaal** | **~20-45 minuten** |

## Critical dependencies

- **Node.js 22+** — moet al geïnstalleerd zijn, installer checkt alleen
- **Internet connection** — voor npm install, playwright download, OAuth flow, scrape, LLM calls
- **Port 3000 + 18800 vrij** — installer crasht als al bezet
- **~1 GB disk** — voor node_modules, prisma client, Chromium, etc.
- **Browser** — voor OAuth flow en de hele UI

## Gaps / friction points

1. **Git clone is manueel** — geen `curl | bash` one-liner nog
2. **npm link is manueel** — user moet `cd cocreatie-cli && npm link` doen
3. **`cocreatie-cli/` npm install ontbreekt** — de daemon's deps worden niet geïnstalleerd door installer
4. **Geen Node bootstrap** — als user geen Node 22+ heeft, installer faalt
5. **SSE crawl buffering bug** — Next.js 15 dev proxy buffert de fetch ReadableStream. Er is een polling workaround maar niet stable (uit CLAUDE.md Known Issues)
6. **macOS-only browser open** — `open` command werkt niet op Linux
7. **Geen pm2 startup** — na server reboot zijn processen weg
8. **Geen rollback** — als iets halverwege faalt, COCREATORS is in een broken state
9. **OAuth requires DNS resolution** — als user op een VPS met alleen IP werkt, moet hij NEXTAUTH_URL tunnelen naar een public hostname

## Cross-references

- Installer details: `../05-cocreatie-cli/installer.md`
- /setup page: `../06-onboarding/setup-page.md`
- Smart onboarding wizard: `../06-onboarding/smart-onboarding.md`
- Provider selection UI: `../06-onboarding/provider-selection.md`
- OAuth flows: `../02-credentials/oauth-flows.md`
- Chris's visie voor "curl install": `../11-vision/target-architecture.md`
