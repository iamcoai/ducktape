# Chris's Visie — zoals geformuleerd op 9 april 2026

Directe quotes en verhaal van Chris over hoe COCREATORS er uit moet zien als product.

## De evolutie van de visie in deze sessie

### Eerste formulering

> "de cocreatie cli is de installer en CLI die resellers en eindklanten kunnen installeren via curl op hun VPS, Mac mini whatever.. en die draait 24/7 op hun machine op de achtergrond en is de 'gateway' voor het cocreators platform. De 'beheerder/admin' praat via de ADMIN chat, eigelijk via de front-end, direct met de cocreatie cli, zonder dat in de terminal te hoeven doen, want MKB ondernemers zijn bang voor de CLI in een terminal. Dat is de hele visie."

### Uitbreiding

> "De cocreatiecli moet dus volledig van ons zijn, ons eigen CLI, AI model agnostic, net zoals openclaw heeft in zijn onboarding + alle functionaliteiten zoals 'doctor' zoals openclaw dat heeft, maar dan voor het cocreators platform"

### Definitieve samenvatting

> "ik snap het zelf bijna niet meer, ik wil gewoon een cocreatie cli die draait, de cocreators werkplek die erop leunt en de alle functies van openwebui en openclaw voor de mkb ondernemer met ALLE functionaliteiten die we nu hebben in het cocreators platform terwijl de 'eindklant/mkb ondernemer' niks hoeft te doen erna in de terminal / CLI"

## Decomposed visie

### Element 1: curl install

**Target**:
```bash
$ curl -fsSL https://install.cocreators.ai | bash
```

**Wat dit command zou moeten doen**:
1. Detecteer OS (macOS / Linux / Windows WSL)
2. Check of Node.js 22+ aanwezig is; installeer via Homebrew / apt / etc. als niet
3. Clone de COCREATORS repo (of download tarball)
4. Run `npm install` in `app/` en `cocreatie-cli/`
5. Run `npx prisma db push` + `prisma generate`
6. Genereer `.env` met random `NEXTAUTH_SECRET`
7. `npm run build`
8. Registreer `cocreatie` als systeem service (launchd plist op Mac, systemd unit op Linux)
9. Start de service
10. Wacht tot poort 3000 responsive
11. Open browser (of print URL voor headless VPS)

**Eindresultaat**: Mac Mini (of VPS) runt COCREATORS 24/7. Reboot = auto restart. User heeft nooit meer een terminal nodig na deze ene command.

### Element 2: cocreatie als gateway

**Huidige staat**: `cocreatie` = bash wrapper. Roept `installer.sh` aan, delegeert naar externe `claude` CLI. Heeft geen eigen runtime, geen eigen gateway.

**Target staat**: `cocreatie` = **de** gateway. Eén Node.js proces dat:
- Luistert op een socket/HTTP voor client requests
- Routeert AI calls naar providers (via gedeelde code met web app)
- Onderhoudt credentials (gedeelde DB met web app)
- Executeert tools (bash, file, db) met permission flow
- Runt geplande taken (cron, heartbeats)
- Is de runtime voor zowel de browser (via HTTP API) als terminal (via CLI REPL)

**Interfaces**:

```
cocreatie gateway (port 3000 + 18800 samengevoegd of alleen 3000)
  │
  ├── HTTP API (Next.js routes)
  │     Browser praat hiermee
  │     - /api/chat/[id]/stream
  │     - /api/admin/chat/stream  (nieuw, vervangt daemon)
  │     - /api/admin/* (bestaande admin routes)
  │     - /api/cocreatie/* (nieuw, gateway commands)
  │
  ├── CLI REPL (stdin/stdout)
  │     `cocreatie` (no args) spawn een REPL die praat met zelfde gateway
  │     - Via embedded Node call of via HTTP localhost
  │     - Eigen engine (geen delegate naar externe `claude`)
  │
  └── Slash commands
        `cocreatie doctor` / `cocreatie onboard` / `cocreatie models list`
        Elk is een dunne HTTP call naar de gateway HTTP API
```

### Element 3: Admin Chat als enige interface

**Huidige staat**: admin kan via de Admin Chat component in de browser met de daemon praten, maar veel dingen moeten nog via de `/admin` tab pages of via terminal commands.

**Target staat**: **alles** via Admin Chat te doen:

- "Bob, voeg Anthropic toe" → triggert OAuth flow in nieuwe browser tab
- "Bob, check of alles werkt" → runt `doctor` en toont resultaat
- "Bob, update COCREATORS" → runt `/update` (git pull + build + reload)
- "Bob, hoeveel hebben we deze maand besteed?" → query `UsageLog` en formatteer
- "Bob, zet een budget van €50 per user" → update `openrouter_guardrails` setting
- "Bob, disable OpenAI voor Jan" → update `User.aiEnabled` of allowlist

De Admin Chat is effectief een **natural language interface** bovenop alle admin functionaliteit. Admin UI tabs blijven bestaan voor power users maar zijn **niet vereist**.

### Element 4: Feature pariteit met OpenClaw + Open-WebUI

Chris noemt deze als referenties. De features die hij expliciet noemt:

**Van OpenClaw**:
- Onboarding flow (zoals `openclaw onboard`)
- `doctor` command voor health checks
- "alle functionaliteiten"

**Van Open-WebUI**:
- Web-native architectuur
- User-friendly admin UI
- (Impliciet) parallel arrays voor multi-URL providers
- (Impliciet) base_model_id custom model wrapping
- (Impliciet) runtime model discovery

### Element 5: "ALLE functionaliteiten die we nu hebben"

Kritiek: **niets mag verloren gaan**. COCREATORS heeft nu al:
- 14 providers in registry
- Multi-credential rotation
- 1891-regel admin UI met 7 secties
- Smart onboarding met 25 branche templates
- 11 wizard componenten
- Encryption (AES-256-GCM)
- Per-user guardrails
- Knowledge base met Wiki maintainer
- Projects, CRM, contacts, sales, invoices modules

In de target state blijft dit allemaal bestaan. De verandering is **hoe het samenhangt**, niet **welke features er zijn**.

## Wat is expliciet NIET in de visie

- **Niet multi-tenant** — COCREATORS is self-hosted, één installatie per klant
- **Niet SaaS** — geen shared cloud, klant host zelf
- **Niet open source** (in de visie) — COCREATORS is een product, niet een tool
- **Niet cross-platform Linux / Windows / Mac equally** — Mac Mini is de eerste klas target, Linux VPS secondair, Windows geen focus
- **Niet met claude-engine.js bundle** — de 13 MB bundled Claude Code fork is een historisch artifact, niet een kern asset
- **Niet met externe `claude` CLI dependency** — de delegate in `bin/cocreatie` is een workaround, niet een feature

## Wat is WEL expliciet in de visie

- **Self-hosted** — klant is dataowner
- **MKB-first** — doelgroep bepaalt UX keuzes
- **Terminal-vrij** na install — kernidee van de hele product positionering
- **Gateway pattern** — één ding bestuurt de rest
- **AI agnostic** — klant kan provider kiezen
- **Admin chat als natural language interface** — de innovative layer bovenop
- **Feature pariteit met wat er nu is** — geen rewrite, wel een restructuring

## Contextuele quotes

Over de hybride problematiek:
> "ik snap het zelf bijna niet meer"

Interpretatie: de huidige staat met daemon + web + CLI + bundled engine is te complex. Chris zoekt **simplificatie**, niet meer lagen.

Over de vorige sessies:
> "oke je gaat echt veeeel te moeilijk doen nu, wat is de implementatie die nu past in ons systeem?"

Interpretatie: **niet groots refactoren**. Pragmatisch werken met wat er al is, gaps vullen. Chris stelt pragmatisme boven architectuurpuriteit.

Over de audit fase:
> "GEEN SHORTCUTS! Voldoet het nu aan dit bericht?"

Interpretatie: **geen half werk**, maar wel pragmatisch. Volledig + pragmatisch.

## Prioriteit volgens de visie

In volgorde van wat Chris impliceert door herhaling:

1. **Installbaar via `curl | bash`** — eerste aanraking van de klant
2. **Gateway pattern** — fundament voor de rest
3. **Admin chat werkt voor alles** — de daagelijkse interactie
4. **Doctor command** — self-diagnose
5. **Onboarding via browser** — klant-ervaring na install

Dit is **niet** een roadmap (Chris zei "niks bouwen") maar een volgorde van belangrijkheid voor als er later wel werk wordt gedaan.

## De spanning met "alles blijft bestaan"

De visie heeft een inherent dilemma:
- **"Alle functionaliteiten die we nu hebben"** → conservatief, geen breaking changes
- **"Gateway pattern met cocreatie als runtime"** → grote architecturale verschuiving

Beide tegelijk = pragmatisch refactor pad waar je de daemon verhuist, niet herbouwd. Gedeelde code tussen web en CLI, niet één grote monolith. Incrementeel, niet big bang.

Dit is waarschijnlijk waarom Chris "niks bouwen" zei — hij wil eerst zeker weten dat de richting klopt voordat iemand begint.

## Cross-references

- Technische target architectuur: `target-architecture.md`
- Wat er moet veranderen: `gaps.md`
- Huidige staat die we vanaf gaan: `../00-overview/status-summary.md`
- Audit bottlenecks die overlappen met de gaps: `../09-audit/bottlenecks.md`
