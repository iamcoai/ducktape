# Vision + Gap Analysis

De target state voor COCREATORS's AI stack zoals Chris (founder) het heeft geformuleerd, en de gap tussen dat en de huidige staat.

## Kern visie (in Chris's woorden, 9 april 2026)

> "Ik wil gewoon een cocreatie cli die draait, de cocreators werkplek die erop leunt en alle functies van openwebui en openclaw voor de mkb ondernemer met ALLE functionaliteiten die we nu hebben in het cocreators platform terwijl de 'eindklant/mkb ondernemer' niks hoeft te doen erna in de terminal / CLI"

## Vertaald naar concreet

Een MKB ondernemer:

1. **Installeert COCREATORS via één curl command**: `curl -fsSL https://install.cocreators.ai | bash`
2. **Dat command bootstrapt alles**: Node indien nodig, clone, install, DB, build, service registry
3. **Registreert `cocreatie` als systeem service**: launchd op Mac, systemd op Linux. 24/7 draaiend op boot.
4. **Opent automatisch de browser** op `http://localhost:3000`
5. **Doet de rest in de browser**: account, provider setup, onboarding, dagelijks gebruik
6. **Gebruikt nooit meer de terminal** na de install
7. **Beheert alles via Admin Chat in de browser**: "Bob, voeg Anthropic toe", "Bob, update COCREATORS", "Bob, check of alles werkt"

## Kernverandering: `cocreatie` is de gateway

In de huidige staat:
- `cocreatie` = bash wrapper + aparte daemon + externe `claude` CLI delegate
- `cocreators-web` = Next.js web app
- Deze zijn losgekoppeld (twee processen, twee codebases)

In de target state:
- `cocreatie` = **de gateway** (one process, owned by us)
- Web app is een **client** van de gateway
- CLI commands zijn **een client** van dezelfde gateway
- Admin chat in browser praat met de gateway
- Alles gedeelde code, één provider routing, één credential store

## Waarom MKB-centric

Uit de vision notes:

> "MKB ondernemers zijn bang voor de CLI in een terminal. Dat is de hele visie."

**Implicaties**:
- Na install, geen terminal interactie meer nodig
- Alles bereikbaar via browser met clickable UI
- Fouten moeten zelf-healing zijn (of Admin Chat vraagt wat te doen)
- Updates gaan automatisch ("Bob, update" in chat → gateway runt update flow)
- Provider management via UI (click Anthropic, volg OAuth, klaar)

## Documenten in deze sectie

| Document | Inhoud |
|---|---|
| `chris-vision.md` | De volledige visie zoals Chris het formuleerde in deze sessie |
| `target-architecture.md` | Hoe de target state er technisch uit ziet |
| `gaps.md` | Wat nu ontbreekt om daar te komen |

## Waar deze vision vandaan komt

- **Sessie van 9 april 2026**: AI agnostic audit + cocreatie-cli analyse
- **Chris's expliciete formulering** in meerdere iteraties van vragen en clarifications
- **Vergelijking met OpenClaw + Open-WebUI**: wat ze elk goed doen + wat COCREATORS daarvan kan overnemen

## Status: NIET geïmplementeerd

Op moment van schrijven (9 april 2026): **geen code is gewijzigd** om naar deze target state te bewegen. Deze documenten zijn **beschrijvend** (wat zou de target state zijn) + **gap analyses** (wat zou moeten veranderen), **niet** een implementation roadmap.

Chris heeft expliciet gezegd: "NOG NIETS BOUWEN". Eerst documenteren van de huidige staat + visie, dan later (eventueel) implementation.

## Hoe te gebruiken

Als je later een implementation roadmap wilt maken:
1. Lees `chris-vision.md` voor de intent
2. Lees `target-architecture.md` voor de technische target
3. Lees `gaps.md` voor concrete items die moeten wijzigen
4. Compare tegen `../09-audit/bottlenecks.md` — veel overlap, want de bottlenecks zijn de gaps
5. Prioriteer: wat heeft de meeste impact met de minste risico?

## Cross-references

- De huidige staat: alle andere secties in `../`
- Bottlenecks die parallel lopen met de gaps: `../09-audit/bottlenecks.md`
- OpenClaw als reference voor het gateway pattern: `../10-references/openclaw.md`
- Open-WebUI als reference voor web-native approach: `../10-references/openwebui.md`
