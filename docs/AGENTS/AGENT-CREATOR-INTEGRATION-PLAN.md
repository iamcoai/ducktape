# Agent Creator Integration Plan

## Doel

COCREATORS krijgt een echte `Agent Creator` die twee donorlagen combineert:

- `claw-code-main` voor local subagent creation, subagent types, system prompt basis en tool allowlists
- `paperclip-reference` voor org-structuur, reporting lines, richer agent config en governance-patronen

## Wat uit `claw-code-main` is overgenomen

Bronpad:
- `/Users/christianbleeker/Downloads/claw-code-main/rust/crates/tools/src/lib.rs`

Overgenomen concepten:
- `subagent_type` normalisatie
- vaste subagent families:
  - `general-purpose`
  - `Explore`
  - `Plan`
  - `Verification`
  - `claw-guide`
  - `statusline-setup`
- vaste tool allowlists per subagent type
- basis system prompt patroon:
  - achtergrond-agent
  - werkt alleen aan gedelegeerde taak
  - gebruikt alleen toegestane tools
  - stelt geen vragen aan gebruiker
  - eindigt compact

Geïmplementeerd in COCREATORS:
- [claw-agent-presets.ts](/Users/christianbleeker/Desktop/cocreators/app/src/lib/claw-agent-presets.ts)

## Wat in COCREATORS nu is toegevoegd

### Backend

- [route.ts](/Users/christianbleeker/Desktop/cocreators/app/src/app/api/agents/route.ts)
  ondersteunt nu:
  - `role`
  - `title`
  - `icon`
  - `capabilities`
  - `reportsTo`
  - `adapterType`
  - `adapterConfig`
  - `tools`

- [route.ts](/Users/christianbleeker/Desktop/cocreators/app/src/app/api/agents/%5Bid%5D/route.ts)
  update ondersteunt nu dezelfde richer configuratie

- [permission-policy.ts](/Users/christianbleeker/Desktop/cocreators/app/src/lib/permission-policy.ts)
  ondersteunt nu zowel:
  - legacy JSON arrays
  - objectvorm met `allowedTools`

### Frontend

- [page.tsx](/Users/christianbleeker/Desktop/cocreators/app/src/app/agents/page.tsx)
  heeft nu:
  - preset selector
  - runtime selector
  - rol / titel / icoon
  - reporting line
  - capabilities veld
  - allowed tools preview
  - richer detail panel met preset/runtime/toolset

## Huidige opslagvorm

Agent knowledge en tooling zitten nu samen in `Agent.tools` als JSON object:

```json
{
  "knowledgeIds": [],
  "knowledgeMode": "manual",
  "allowedTools": ["read_file", "glob_search"],
  "subagentType": "Explore"
}
```

Dit is bewust gekozen zodat:
- knowledge selectie intact blijft
- donor allowlists erbij kunnen
- bestaande agent-execution flows niet breken

## Volgende stap

De volgende integratieslag voor de Agent Creator is:

1. preset packs voor MKB-rollen
2. onboarding laten kiezen welke preset agents aan/uit staan
3. per agent zichtbaar maken:
   - waarom hij bestaat
   - welke knowledge hij gebruikt
   - wat hij wel mag
   - wat hij niet mag
4. reporting/org-chart logica verder verdiepen
5. instructions bundle editor toevoegen
