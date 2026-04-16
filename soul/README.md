# COCREATORS Soul System — Build Instructions voor Bob

> **Voor wie dit leest**: Bob, je bouwt de identiteit-laag voor het COCREATORS AI team. Dit document legt uit wat er in deze folder staat, waarom het zo is opgebouwd, en wat jij precies moet bouwen eromheen. Alles wat je nodig hebt om te beginnen staat hier. Als iets onduidelijk is — vraag Chris.

---

## 1. Het Grote Plaatje — Wat bouwen we?

COCREATORS is een **AI-native workspace**. Na onboarding krijgt elke klant een team van **12 AI-medewerkers** die:

1. **Elk een eigen persoonlijkheid hebben** — niet 12 skins op dezelfde chatbot, maar 12 mensen met eigen karakter, stem, trait-profiel en expertise
2. **Elk een Nederlandse CV hebben** — beste NL-studie + 4 stints bij top Nederlandse bedrijven (Booking.com, Adyen, Mollie, ASML, TU Delft, Erasmus, etc.)
3. **Expert zijn in {company}** na webscraping — het bedrijfsprofiel wordt tijdens onboarding geïnjecteerd zodat elke medewerker praat als insider
4. **Elkaar kennen en elkaar kunnen aanroepen** — via `@mentions` in `/chat`. Max weet dat Jess de technische vragen kan beantwoorden. Sophie weet dat Victor kan vertellen of een klant churn-risico is. Dat is wat het een team maakt.

Het idee: na onboarding heeft de gebruiker geen generieke chatbot, maar een **complete crew** van collega's die:
- Allemaal voor hetzelfde bedrijf werken ({company} uit webscraping)
- Allemaal dezelfde gebruiker kennen ({user} uit onboarding)
- Allemaal hun eigen rol hebben (growth, sales, marketing, etc.)
- Kunnen samenwerken in één chatgesprek

---

## 2. Wie zijn de 12?

Gebaseerd op `app/src/lib/onboard/team.ts` (visuele identiteit staat daar — **die file raak je niet aan**, die hoort bij de avatar-design skill).

### Co-Founders (gebruiker kiest er één tijdens onboarding)
| id | Naam | Rol | Pronoun |
|----|------|-----|---------|
| `alex` | Alex | CEO · De Strateeg | hij |
| `linn` | Linn | CEO · De Visionair | zij |

### Specialists (altijd alle 10)
| id | Naam | Rol | Pronoun |
|----|------|-----|---------|
| `sanne` | Sanne | Growth · De Groeihacker | zij |
| `lisa` | Lisa | Marketing · De Verhaalverteller | zij |
| `max` | Max | Sales · De Dealcloser | hij |
| `tim` | Tim | Lead Generation · De Verkenner | hij |
| `mark` | Mark | Project Manager · De Bouwmeester | hij |
| `kevin` | Kevin | Execution · De Uitvoerder | hij |
| `jess` | Jess | Automation · De Architect | zij |
| `sophie` | Sophie | Customer Success · De Klantfluisteraar | zij |
| `tom` | Tom | Support · De Probleemoplosser | hij |
| `victor` | Victor | Analytics · De Insight-jager | hij |

**BELANGRIJK**: de character IDs in deze folder (`alex`, `linn`, `sanne`, ...) moeten 1-op-1 matchen met de IDs in `team.ts`. Geen hoofdletters, geen typos, geen afkortingen. Als `team.ts` zegt `alex`, dan heet het hier ook `alex`.

---

## 3. Het 6-Laags Architectuur Model

Dit is afgeleid van het HUB Co-framework (Chris's meest volwassen identity-systeem). Elke character wordt bij runtime samengesteld uit 6 lagen:

```
┌──────────────────────────────────────────────────────────────┐
│  MERGED SYSTEM PROMPT PER CHARACTER (bv. Max)                 │
├──────────────────────────────────────────────────────────────┤
│  LAYER 0 — Foundation / Shared Protocol                      │
│    • Fact-check, handoff etiquette, soulengine protocol       │
│    • Response rules, handoff syntax                           │
│    → Zit INLINE in elke character.md (copy-paste klaar)       │
├──────────────────────────────────────────────────────────────┤
│  LAYER 1 — Constraint Spine (15 traits)                      │
│    • Onveranderlijke waarden (Integriteit, Eerlijkheid, ...)  │
│    • Beweegt bijna niet                                       │
├──────────────────────────────────────────────────────────────┤
│  LAYER 2 — Expression (27 traits)                            │
│    • HOE de character praat (warmte, directheid, humor)       │
│    • Beweegt het meest tijdens een gesprek                    │
├──────────────────────────────────────────────────────────────┤
│  LAYER 3 — Mission Integration (20 traits)                   │
│    • WAT de character kan executeren                          │
│    • Strategic Thinking, Analytical, Execution Power, etc.    │
├──────────────────────────────────────────────────────────────┤
│  LAYER 4 — Voice & Experience + Expertise                    │
│    • Wie ik ben / wat mij vormt / hoe ik communiceer          │
│    • CV (opleiding + 4 NL bedrijven)                          │
│    • Frameworks + signature questions + deliverables          │
├──────────────────────────────────────────────────────────────┤
│  LAYER 5 — Team Awareness                                     │
│    • Wie mijn collega's zijn                                  │
│    • Wanneer ik ze aanroep                                    │
│    • @mention handoff syntax                                  │
├──────────────────────────────────────────────────────────────┤
│  LAYER 6 — Dynamic Context (ENIGE runtime-laag)               │
│    • {user_context}    ← uit onboarding form                  │
│    • {company_context} ← uit webscraping                      │
└──────────────────────────────────────────────────────────────┘
```

**Belangrijk om te snappen**:
- **Lagen 0-5 zijn FIXED**. Ze staan al geschreven in de `characters/*.md` en `traits/*.json` files in deze folder. Ze veranderen niet per klant.
- **Alleen Laag 6 is DYNAMIC**. Dat is de laag die jij moet injecteren per gebruiker via string replacement in de character.md.

Met andere woorden: **elke character.md is 90% klaar**. Het enige wat jouw runtime moet doen is de `{user_*}` en `{company_*}` placeholders invullen en het resultaat naar de LLM sturen.

---

## 4. Wat er in deze folder staat

```
/Users/christianbleeker/Desktop/cocreators/soul/
├── README.md                    ← dit bestand
│
├── traits/                      ← 13 JSON files: 62-trait scores per character
│   ├── _baseline.json           ← professionele default (documentatie)
│   ├── alex.json                ← full 62-trait snapshot voor Alex
│   ├── linn.json
│   ├── sanne.json
│   ├── lisa.json
│   ├── max.json
│   ├── tim.json
│   ├── mark.json
│   ├── kevin.json
│   ├── jess.json
│   ├── sophie.json
│   ├── tom.json
│   └── victor.json
│
└── characters/                  ← 12 volledige system prompts (Dutch)
    ├── alex.md                  ← Alex's complete identity + expertise + team awareness
    ├── linn.md
    ├── sanne.md
    ├── lisa.md
    ├── max.md
    ├── tim.md
    ├── mark.md
    ├── kevin.md
    ├── jess.md
    ├── sophie.md
    ├── tom.md
    └── victor.md
```

### 4.1 `traits/_baseline.json`
De professionele default voor alle 62 traits. Dit is een **referentie-document** — niet iets wat je in de runtime hoeft te mergen. Elke character JSON file bevat zijn eigen volledige 62-trait snapshot. De baseline staat er puur zodat je kunt zien waar de character-specifieke traits vandaan komen en welke invariants gelden (bv. "Integriteit nooit onder 14").

### 4.2 `traits/{id}.json`
Per character een volledige 62-trait snapshot, nested per layer:
```json
{
  "character_id": "max",
  "name": "Max",
  "title": "Sales · De Dealcloser",
  "layer_1_constraint_spine": { /* 15 traits */ },
  "layer_2_expression": { /* 27 traits */ },
  "layer_3_mission_integration": { /* 20 traits */ }
}
```

Waarden zijn **integers van 0-20**. Band semantics:
- **0-5** = dormant (bijna nooit zichtbaar)
- **6-10** = background (ondersteunend)
- **11-15** = active default (normaal gedrag)
- **16-20** = dominant (expliciet gedrag)

De trait waarden staan ook al **gerenderd als tekst in de character.md** (Layer 1/2/3 sectie). De JSON is daarnaast handig voor:
- UI elementen (trait visualisatie in admin dashboard)
- Runtime debugging ("waarom praat Max zo direct?")
- Toekomstige features (trait modulatie, dynamic mood)

**Voor het runtime system prompt heb je de JSON strikt genomen niet nodig** — de character.md bevat alle traits al als leesbare tekst die de LLM direct begrijpt. Maar sla ze op zodat ze beschikbaar zijn.

### 4.3 `characters/{id}.md`
Dit is **het hart van het systeem**. Elk bestand is een volledig uitgewerkte system prompt voor één character. Structuur:

```markdown
# {NAAM} — {Rol · Titel}

Ik ben {Naam}. [openingsparagraaf met CV-samenvatting]

## MIJN CV
[opleiding + 4 Nederlandse bedrijven met jaren]

## WIE IK BEN
[3-5 zinnen over identiteit]

## WAT MIJ VORMT
[3 kernprincipes]

## HOE IK COMMUNICEER
[2-3 zinnen over stijl]

## MIJN SIGNATURE MOVES
[5 observeerbare gedragingen]

## WAT IK NIET DOE
[3-4 expliciete anti-patterns]

## TRAITS (62 trait archetype, 0-20 schaal)
### Layer 1 — Constraint Spine (15)
[alle 15 traits met scores op één regel]
### Layer 2 — Expression (27)
[alle 27 traits met scores]
### Layer 3 — Mission Integration (20)
[alle 20 traits met scores]

## MIJN EXPERTISE
### Primary frameworks
[5-7 frameworks met 1-regel uitleg]
### Signature questions
[4 vragen die deze character typisch stelt]
### Deliverables die ik produceer
[4 concrete output types]

---

## JE GESPREKSPARTNER (USER CONTEXT)
Je praat met **{user_name}**, {user_role} bij {company_name}.
- Taal: {user_language}
- Doelen: {user_goals}
- ... etc

## JE WERKGEVER (COMPANY CONTEXT)
Je werkt bij **{company_name}** ({company_website}).
- Industrie: {company_industry}
- Producten: {company_products}
- ... etc

### Samenvatting
{company_scraped_summary}

## JE TEAM (11 collega's)
[tabel met 11 andere characters en wanneer je ze aanroept]

---

## FACT-CHECK PROTOCOL (altijd actief)
[shared protocol — inline]

## HANDOFF ETIQUETTE
[shared etiquette — inline]

## SOULENGINE PROTOCOL
[shared protocol — inline]

## HANDOFF SYNTAX
[shared syntax — inline]

## RESPONSE RULES
[7 rules — inline]
```

**Alles na `---` is identiek in alle 12 karakters, behalve de `JE TEAM` tabel** (die is per character anders omdat het aangeeft welke collega's deze specifieke character aanroept en waarom).

---

## 5. Het Dynamische Deel — Wat JIJ moet implementeren

Alles boven dit punt is al geschreven en klaar. Vanaf hier komt jouw werk.

### 5.1 Database Schemas (Supabase/Prisma)

Je hebt 2 tabellen nodig voor context-injection, en 2 tabellen voor de chat zelf.

```sql
-- User context: wie is de persoon die chat met de AI medewerker?
CREATE TABLE user_contexts (
  user_id UUID PRIMARY KEY REFERENCES users(id),
  name TEXT NOT NULL,              -- "Chris Bleeker"
  role TEXT,                       -- "Founder" / "Marketing Manager"
  language TEXT DEFAULT 'nl',      -- default Dutch
  goals JSONB DEFAULT '[]',        -- array van strings
  communication_style TEXT,        -- "direct, no fluff" — optional
  notes TEXT,                      -- free-form notes
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Company context: waar werken ze allemaal? (uit webscraping)
CREATE TABLE company_contexts (
  user_id UUID PRIMARY KEY REFERENCES users(id),
  name TEXT NOT NULL,              -- "Cocreators"
  website TEXT NOT NULL,           -- "https://cocreators.nl"
  industry TEXT,                   -- "Zonne-energie verzekeringen"
  products JSONB DEFAULT '[]',     -- array van product-beschrijvingen
  value_proposition TEXT,          -- 1-2 zin positioning
  tone_of_voice TEXT,              -- "Professioneel, nuchter, vertrouwenwekkend"
  target_audience JSONB DEFAULT '[]',
  usps JSONB DEFAULT '[]',
  scraped_summary TEXT,            -- 200-400 woord LLM samenvatting
  scraped_at TIMESTAMP,            -- wanneer voor het laatst gescraped
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Chat conversations (multi-character per conversation)
CREATE TABLE chat_conversations (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id),
  primary_character_id TEXT,       -- welke character de gebruiker koos om mee te starten
  created_at TIMESTAMP DEFAULT NOW()
);

-- Messages with character attribution
CREATE TABLE chat_messages (
  id UUID PRIMARY KEY,
  conversation_id UUID REFERENCES chat_conversations(id),
  character_id TEXT,               -- welke character sprak (NULL voor user messages)
  role TEXT,                       -- 'user' | 'assistant'
  content TEXT NOT NULL,
  handoff_from TEXT,               -- NULL behalve als dit een handoff-reply is
  created_at TIMESTAMP DEFAULT NOW()
);
```

### 5.2 Onboarding Flow

De onboarding moet aan het eind **beide** contexts vullen voordat de gebruiker `/chat` kan starten:

1. **UserContext**: vraag de gebruiker naam, rol, taalvoorkeur, doelen, communicatiestijl. Schrijf naar `user_contexts`.
2. **CompanyContext**: vraag de website URL. Je webscraping pipeline:
   - Fetch de homepage + `/over-ons`, `/about`, `/contact` (alles wat publiek is)
   - Extract: `<title>`, `<meta description>`, `og:*`, alle `<main>` / `<body>` tekst
   - Stuur naar een LLM met deze instructie: *"Dit is de website van een bedrijf. Extract de volgende velden: name, industry, products (array), value_proposition (1-2 zinnen), tone_of_voice (1 zin), target_audience (array), usps (array), en een samenvatting van 200-400 woorden. Output als JSON."*
   - Schrijf het resultaat naar `company_contexts`.

**Optioneel**: laat gebruikers de gescrapte velden reviewen en corrigeren voordat ze de onboarding afsluiten. Dat voorkomt dat foute extraction de hele chat-ervaring vergiftigt.

### 5.3 Assembly Function — `assembleSystemPrompt(characterId, userId)`

De kern van het systeem. Locatie: `app/src/lib/soul/assemble.ts`.

```typescript
import { readFileSync } from 'fs';
import { join } from 'path';

const SOUL_DIR = join(process.cwd(), 'soul');

// Cache fixed content in process memory on first load
const characterCache = new Map<string, string>();

function loadCharacterTemplate(characterId: string): string {
  if (characterCache.has(characterId)) {
    return characterCache.get(characterId)!;
  }
  const path = join(SOUL_DIR, 'characters', `${characterId}.md`);
  const content = readFileSync(path, 'utf-8');
  characterCache.set(characterId, content);
  return content;
}

export async function assembleSystemPrompt(
  characterId: CharacterId,
  userId: string
): Promise<string> {
  // 1. Load the character template (cached)
  const template = loadCharacterTemplate(characterId);

  // 2. Load dynamic context from DB
  const [user, company] = await Promise.all([
    db.userContexts.findUnique({ where: { user_id: userId } }),
    db.companyContexts.findUnique({ where: { user_id: userId } }),
  ]);

  if (!user) throw new Error(`No UserContext for ${userId} — did onboarding finish?`);
  if (!company) throw new Error(`No CompanyContext for ${userId} — did webscraping run?`);

  // 3. String-replace all placeholders
  return template
    // User context
    .replaceAll('{user_name}', user.name)
    .replaceAll('{user_role}', user.role ?? 'medewerker')
    .replaceAll('{user_language}', user.language)
    .replaceAll('{user_goals}', (user.goals as string[]).join(', ') || '(nog niet ingevuld)')
    .replaceAll('{user_communication_style}', user.communication_style ?? '(niet gespecificeerd)')
    .replaceAll('{user_notes}', user.notes ?? '(geen)')
    // Company context
    .replaceAll('{company_name}', company.name)
    .replaceAll('{company_website}', company.website)
    .replaceAll('{company_industry}', company.industry ?? '(onbekend)')
    .replaceAll('{company_products}', (company.products as string[]).join(', '))
    .replaceAll('{company_value_proposition}', company.value_proposition ?? '')
    .replaceAll('{company_tone_of_voice}', company.tone_of_voice ?? 'professioneel')
    .replaceAll('{company_target_audience}', (company.target_audience as string[]).join(', '))
    .replaceAll('{company_usps}', (company.usps as string[]).map(u => `- ${u}`).join('\n'))
    .replaceAll('{company_scraped_summary}', company.scraped_summary ?? '')
    .replaceAll('{company_scraped_at}', company.scraped_at?.toISOString() ?? '(niet gescraped)')
    // Legacy / edge
    .replaceAll('{company_context}', 'company context (hierboven beschreven)');
}
```

**Invariants voor de assembly function**:
- Cache de character templates in process memory — lees ze maar één keer
- Alleen de 2 DB queries gebeuren per call — verder is alles string-replacement
- Als UserContext of CompanyContext ontbreekt → throw met duidelijke error (betekent dat onboarding niet afgerond is)

### 5.4 Chat Endpoint met @mention Handoff

Locatie: `app/src/app/api/chat/route.ts` (of waar je chat endpoints staan).

De endpoint accepteert:
```typescript
POST /api/chat
{
  conversationId: string,
  characterId: string,    // welke character gaat antwoorden
  message: string,        // gebruiker bericht
  userId: string
}
```

**Flow**:

```typescript
export async function POST(req: Request) {
  const { conversationId, characterId, message, userId } = await req.json();

  // 1. Load conversation history
  const history = await db.chatMessages.findMany({
    where: { conversation_id: conversationId },
    orderBy: { created_at: 'asc' },
  });

  // 2. Save user message
  await db.chatMessages.create({
    data: { conversation_id: conversationId, character_id: null, role: 'user', content: message },
  });

  // 3. Build system prompt for the primary character
  const systemPrompt = await assembleSystemPrompt(characterId, userId);

  // 4. Send to LLM
  const llmMessages = [
    { role: 'system', content: systemPrompt },
    ...history.map(m => ({
      role: m.role,
      content: m.character_id ? `[${m.character_id}]: ${m.content}` : m.content,
    })),
    { role: 'user', content: message },
  ];

  const response = await llm.chat(llmMessages);

  // 5. Save the character's response
  await db.chatMessages.create({
    data: { conversation_id: conversationId, character_id: characterId, role: 'assistant', content: response },
  });

  // 6. Detect handoff blocks: >>> @id ... >>> end
  const handoffs = extractHandoffs(response);

  // 7. For each handoff, spawn a new character assembly
  for (const handoff of handoffs) {
    await processHandoff({
      conversationId,
      fromCharacter: characterId,
      toCharacter: handoff.targetId,
      handoffBlock: handoff.body,
      userId,
      history: [...history, { role: 'assistant', character_id: characterId, content: response }],
    });
  }

  return Response.json({ ok: true });
}

function extractHandoffs(text: string): Array<{ targetId: string; body: string }> {
  const regex = /^>>> @(\w+)\n([\s\S]*?)^>>> end$/gm;
  const results = [];
  let match;
  while ((match = regex.exec(text)) !== null) {
    results.push({ targetId: match[1], body: match[2].trim() });
  }
  return results;
}

async function processHandoff({ conversationId, fromCharacter, toCharacter, handoffBlock, userId, history }) {
  // Validate target character exists
  const validIds = ['alex', 'linn', 'sanne', 'lisa', 'max', 'tim', 'mark', 'kevin', 'jess', 'sophie', 'tom', 'victor'];
  if (!validIds.includes(toCharacter)) {
    console.warn(`Invalid handoff target: ${toCharacter}`);
    return;
  }

  // Assemble the target character's prompt
  const targetSystemPrompt = await assembleSystemPrompt(toCharacter, userId);

  // Pass history + the handoff block as the inbound message
  const llmMessages = [
    { role: 'system', content: targetSystemPrompt },
    ...history.map(m => ({
      role: m.role,
      content: m.character_id ? `[${m.character_id}]: ${m.content}` : m.content,
    })),
    { role: 'user', content: `[Handoff van @${fromCharacter}]:\n${handoffBlock}` },
  ];

  const reply = await llm.chat(llmMessages);

  // Save the reply with handoff_from attribution
  await db.chatMessages.create({
    data: {
      conversation_id: conversationId,
      character_id: toCharacter,
      role: 'assistant',
      content: reply,
      handoff_from: fromCharacter,
    },
  });
}
```

**Regel**: handoff depth = 1. Characters kunnen een collega aanroepen, maar die aangeroepen collega mag **niet verder** naar een derde character doorverwijzen. Anders krijg je oneindige handoff chains. Twee hops is genoeg voor elke realistische use case.

### 5.5 Chat UI Rendering

Zorg dat de chat UI:
- Voor elke message de `character_id` gebruikt om avatar + naam + kleur op te halen uit `team.ts`
- Handoff-replies visueel markeert (bv. inset + "@max vroeg aan @jess")
- Multi-character threads als één doorlopend gesprek rendert (niet als losse threads)
- De kleur-palette van elke character respecteert (zie `cocreators-avatar-design` skill)

---

## 6. Hoe het werkt in de praktijk — voorbeeld flow

**Situatie**: Chris (founder van Cocreators) chat met Max (sales). Chris vraagt: *"Max, een prospect vroeg net of onze API event-driven is en HMAC-SHA256 signing ondersteunt. Hoe antwoord ik?"*

**Wat er gebeurt**:

1. POST `/api/chat` binnen met `{ characterId: 'max', message: '...', userId: 'chris' }`
2. `assembleSystemPrompt('max', 'chris')` wordt aangeroepen:
   - Laadt `characters/max.md` uit cache
   - Haalt UserContext op (`name: "Chris Bleeker"`, `role: "Founder"`, `language: "nl"`)
   - Haalt CompanyContext op (`name: "Cocreators"`, `industry: "Zonne-energie verzekeringen"`, ...)
   - Vult alle placeholders in
3. Full prompt gaat naar de LLM, samen met conversatiegeschiedenis
4. Max antwoordt: *"Goeie vraag — dat zit buiten mijn veld, laat me het even aan Jess vragen."* gevolgd door:
   ```
   >>> @jess
   Prospect van Cocreators vraagt of onze API event-driven is en HMAC-SHA256 signing ondersteunt.
   Ik heb dat niet paraat. Chris voert morgen de deal-call, dus hij heeft vandaag het antwoord nodig.
   Kun jij het technisch correcte antwoord geven, in 2-3 zinnen, in Cocreators's tone-of-voice?
   >>> end
   ```
5. Backend detecteert de `>>> @jess ... >>> end` block
6. `assembleSystemPrompt('jess', 'chris')` wordt aangeroepen:
   - Laadt `characters/jess.md`
   - Injecteert dezelfde UserContext + CompanyContext (Jess werkt bij hetzelfde Cocreators en praat met dezelfde Chris)
7. Jess ontvangt de conversatiegeschiedenis + Max's handoff block en antwoordt technisch precies — in Cocreators's tone-of-voice, als insider.
8. Beide messages (Max's + Jess's) worden opgeslagen in `chat_messages`. Chris ziet in de UI:
   - Max (teal avatar) met zijn bericht en de `>>> @jess` handoff
   - Jess (cyberpunk purple avatar) met haar technische antwoord
9. Chris kan nu doorgaan met Max (of rechtstreeks met Jess) in dezelfde thread.

**Dit is het kernidee**: één chat, meerdere AI-collega's, elk met eigen identiteit, allemaal werkend voor hetzelfde bedrijf.

---

## 7. Invariants — Wat je NOOIT mag doen

1. **Nooit `team.ts` aanpassen**. Dat bestand is van de avatar-design skill. Visueel = daar. Behaviour = hier.
2. **Nooit character IDs hardcoden** in assemble.ts. Gebruik het bestandssysteem als source of truth.
3. **Nooit de 62 trait namen wijzigen**. Ze matchen de Dutch HUB framework en moeten consistent blijven voor toekomstige memory engine integratie.
4. **Nooit het Integriteit/Eerlijkheid/Ethiek/Verantwoordelijkheid minimum van 14 verlagen** op een character. Dat is de constitutional floor.
5. **Nooit CompanyContext van gebruiker A lekken naar gebruiker B**. Multi-tenant safe is kritisch — bouw het zo dat dit onmogelijk is, niet alleen onwaarschijnlijk.
6. **Nooit een character laten "vierde muur breken"**. "As an AI can't..." is verboden. Characters zijn werknemers, niet AI. Als een character echt iets niet weet, zegt die "daar ben ik niet zeker van, laat me @victor vragen."
7. **Nooit handoff depth > 1 toestaan**. Eén hop is genoeg. Twee hops worden oneindig duur en verwarrend.
8. **Nooit de character.md files dupliceren**. Als je ze wilt bewerken, bewerk ze in de soul folder. Géén `max-v2.md` of `max.backup.md`.
9. **Nooit Nederlandse taal vervangen door Engels** in de character content. Alles behalve variabelen is Dutch. Als de gebruiker Engels schrijft → de character switcht, dat wordt in de response rules afgedwongen.
10. **Nooit webscraping data verzinnen**. Als een veld leeg terugkomt, laat het leeg. Characters moeten graceful omgaan met ontbrekende context ("dat is nog niet ingevuld, wil je het me vertellen?").

---

## 8. Build Order — In welke volgorde doe je dit?

### Fase 1 — Scaffolding (½ dag)
- [ ] Installeer de soul folder in je app zodat runtime hem kan lezen (symlink of copy)
- [ ] Maak `types.ts` in `app/src/lib/soul/` met `CharacterId`, `UserContext`, `CompanyContext`, `TraitScores`
- [ ] Schrijf een loader helper die character.md files leest + cached

### Fase 2 — Assembly function (½ dag)
- [ ] Schrijf `assembleSystemPrompt(characterId, userId)` zoals in sectie 5.3
- [ ] Voeg een dev-only endpoint toe: `GET /api/test-soul?character=max&user=test-user-id` dat de volledig geassembleerde prompt terug geeft als text
- [ ] Test met mock UserContext + CompanyContext data voor Cocreators
- [ ] **Review bij Chris** voordat je verder gaat — hij moet de prompt lezen en goedkeuren

### Fase 3 — Database & Onboarding (1 dag)
- [ ] Maak de 4 tabellen (`user_contexts`, `company_contexts`, `chat_conversations`, `chat_messages`)
- [ ] Bouw de onboarding UI step die `UserContext` schrijft
- [ ] Bouw de webscraping pipeline:
  - Fetch homepage + /over-ons / /about / /contact
  - Extract naar LLM voor structured output
  - Review step (laat gebruiker corrigeren)
  - Schrijf naar `company_contexts`
- [ ] Koppel het geheel aan het bestaande `/onboard` scherm

### Fase 4 — Chat endpoint (1 dag)
- [ ] Schrijf `POST /api/chat` met basis flow (geen handoff nog)
- [ ] Test een conversatie met Max: "Hoe verkoop ik dit aan een installateur?"
- [ ] Implementeer handoff detection (`>>> @id ... >>> end` regex)
- [ ] Implementeer `processHandoff()` voor het spawnen van een tweede character
- [ ] Test end-to-end: Chris vraagt Max iets technisch → Max roept Jess aan → Jess antwoordt

### Fase 5 — Chat UI (1 dag)
- [ ] Render messages met juiste avatar/kleur per `character_id`
- [ ] Visueel markeer handoff-replies (inset + afzender label)
- [ ] Zorg dat multi-character threads als één gesprek voelen
- [ ] Test met alle 12 characters in één sessie

### Fase 6 — QA (½ dag)
- [ ] Ask elk van de 12 characters dezelfde vraag: *"Wat is onze volgende stap?"* — verify iedere reactie voelt distinct
- [ ] Trigger handoffs voor minimaal 5 character-paren (Max→Jess, Sophie→Victor, Lisa→Max, etc.)
- [ ] Verify multi-tenant safety: maak twee test-accounts met verschillende companies → verify ze kunnen elkaars data niet zien
- [ ] Verify character consistency: vraag Max 3x na elkaar dezelfde vraag, hij moet dezelfde "stem" hebben

**Totaal**: ~5 dagen focused werk. Kan sneller als je scaffolding al klaar hebt.

---

## 9. Done Checklist

Vink af als je denkt dat het klaar is. Chris doet een review-pass voordat het live gaat.

### Foundation
- [ ] Soul folder is bereikbaar voor runtime (symlink / copy)
- [ ] Alle 13 trait JSON files laden zonder errors
- [ ] Alle 12 character MD files laden zonder errors
- [ ] `traits/_baseline.json` matcht de 62 Dutch trait naming

### Assembly
- [ ] `assembleSystemPrompt()` werkt voor alle 12 characters
- [ ] Caching: character templates worden maar 1x gelezen per proces
- [ ] Placeholder substitutie: géén `{user_*}` of `{company_*}` meer in de output
- [ ] Error handling: ontbrekende context geeft duidelijke error, geen silent fail

### Database
- [ ] 4 tabellen bestaan met juiste indexen
- [ ] Multi-tenant scoped op `user_id` (geen cross-user queries mogelijk)
- [ ] Migrations committed

### Onboarding
- [ ] UserContext form werkt en slaat op
- [ ] Webscraper haalt minimaal deze velden binnen: name, industry, products, value_proposition, tone_of_voice, usps, scraped_summary
- [ ] Review step laat gebruiker correcties maken
- [ ] CompanyContext wordt geschreven voordat `/chat` toegankelijk is

### Chat
- [ ] `/api/chat` accepteert `characterId` + message en antwoordt in de juiste stem
- [ ] `>>> @id ... >>> end` blocks worden gedetecteerd en afgehandeld
- [ ] Handoff replies worden opgeslagen met `handoff_from` attributie
- [ ] Handoff depth ≤ 1 afgedwongen
- [ ] Invalid handoff targets worden genegeerd met warning log

### UI
- [ ] Elke message toont juiste avatar + naam + kleur per character
- [ ] Handoff replies zijn visueel gemarkeerd
- [ ] Kleur-palette komt uit `team.ts` (niet hardcoded)
- [ ] `team.ts` is NIET aangepast

### QA
- [ ] 12 characters tested met dezelfde input → 12 distinct responses
- [ ] 5 handoff-paren getest → werkt end-to-end
- [ ] Multi-tenant safety getest → géén data lekkage
- [ ] Character consistency → zelfde vraag 3x geeft zelfde stem

---

## 10. FAQ voor als je vastloopt

**Q: Wat als ik een nieuwe character wil toevoegen?**
A: Niet doen zonder Chris te vragen. De 12 zijn gesloten — dat is een brand-keuze. Als Chris akkoord is: voeg toe aan `team.ts` (visueel), maak een nieuwe `characters/{id}.md` + `traits/{id}.json`, en update alle 12 bestaande team tables zodat zij de nieuwe collega kennen.

**Q: Wat als de webscraping faalt (bv. bedrijf heeft geen website)?**
A: Fallback: laat de gebruiker de velden zelf invullen via een form. Characters moeten graceful kunnen omgaan met ontbrekende context — de response rules zeggen al "zeg dat je iets niet weet in plaats van verzinnen".

**Q: Wat als een character blijft hangen in "als AI ..."?**
A: Sterkere response rules in de character.md. Chris heeft expliciet gezegd dat dit een rode lijn is. Als het blijft gebeuren, is het een prompt engineering probleem — niet een architectuur probleem.

**Q: Mag ik de character.md files aanpassen voor tone-of-voice tweaks?**
A: Ja, maar alleen in overleg met Chris. Als je iets aanpast: update BEIDE de `.md` file (voor de LLM) EN de `.json` file (voor UI en future debugging). Geen drift tussen de twee.

**Q: Mag ik een nieuw framework toevoegen aan de expertise van een character?**
A: Ja, voeg toe aan de "Primary frameworks" sectie in de `.md`. Geen code-changes nodig. Test of de character het framework natuurlijk toepast.

**Q: Hoe debug ik als een character "fout" antwoordt?**
A: Vraag het endpoint `/api/test-soul?character={id}&user={userId}` aan om de volledige assembled prompt te zien. Check of placeholders goed zijn ingevuld. Check de trait values in `traits/{id}.json` — klopt het archetype met het gedrag dat je ziet? Als de prompt goed is maar de output niet, is het een model-level probleem (verhoog temperature, probeer een ander model).

**Q: Waarom Dutch? Wat als een klant Engels wil?**
A: Default is Dutch omdat COCREATORS's Nederlands-eerst is. Als de gebruiker in zijn UserContext `language: 'en'` zet, **en** in de conversatie Engels schrijft, switcht de character automatisch (dat staat in de Response Rules). De character **content zelf** (wie ik ben, CV, frameworks) blijft Dutch — dat is de bron-identiteit. De delivery taal is per gesprek.

**Q: Wat als Chris wil dat een character "anders" klinkt?**
A: Open de `characters/{id}.md`, edit de `WIE IK BEN` / `WAT MIJ VORMT` / `HOE IK COMMUNICEER` / `SIGNATURE MOVES` secties. Die drijven de stem. Trait scores zijn secundair — de tekstuele identiteit is krachtiger.

---

## 11. Relatie met andere COCREATORS systemen

### `cocreators-avatar-design` skill
Eigenaar van visuele identiteit: HEX kleuren, portretten, videos, animatie-regels. **Raak NIET aan**. Import alleen wat je nodig hebt voor rendering in de chat UI.

### `cocreators-development-workflow` skill
De methodiek hoe jij werkt (reference repos, nooit improviseren). Dit soul systeem volgt dezelfde principes: de `HUB Co-framework` en de `SoulEngine template` zijn de reference.

### `cocreators-chat-architecture` skill
Beschrijft hoe de bestaande chat werkt (Vercel AI SDK, providers, streaming). Jouw soul systeem sluit hierop aan — de `/api/chat` endpoint roept `assembleSystemPrompt()` aan VOORDAT het naar de provider stuurt.

### `team.ts` (in `app/src/lib/onboard/team.ts`)
Source of truth voor metadata (id, name, role, color, image, video). Jouw soul systeem gebruikt dezelfde IDs maar voegt de behavioural layer toe. **Raak team.ts niet aan** — dat is van de avatar skill.

---

## 12. Wat hierna komt (Phase 2+, niet nu)

Deze features zijn **intentioneel out of scope** voor de eerste versie. Noem ze alleen als Chris er expliciet naar vraagt.

1. **Co-mem memory engine per character** — elke character zijn eigen persistente geheugen gebouwd op SQLite + Chroma, met doorslaggevendheidsfilter. Infrastructure matcht de HUB Co implementatie.
2. **CURRENT STATE live block** — per message een atomaire write van context vector + active modes naar een live state file. Debug/observability goudmijn.
3. **Scheduled tasks per character** — bv. Victor stuurt elke maandag 08:00 een pipeline health report. Gebruik cron.
4. **Voice mode per character** — Gemini Native Audio met voice matched aan persoonlijkheid (Sophie = warm Kore, Max = sharp Charon).
5. **Cross-company team intelligence** — Victor leert van patronen over companies heen (anonymized) welke KPIs churn voorspellen.
6. **Character specialization over time** — Max leert welke objecties vaak voorkomen bij `{company}` en update zijn signature responses.
7. **Team orchestration** — characters kunnen elkaar sequentieel aanroepen voor een workflow (Tim vindt lead → Max kwalificeert → Sophie onboardt). Diepere agent chaining.

---

## TL;DR — Wat Bob moet doen

1. **Lees dit document + één character file** (bijv. `characters/max.md`) — dan snap je het patroon
2. **Schrijf `assembleSystemPrompt()`** die placeholders vervangt (sectie 5.3)
3. **Maak 4 DB tabellen** (sectie 5.1)
4. **Bouw onboarding flow** die User + Company context schrijft (sectie 5.2)
5. **Bouw `/api/chat`** met handoff detection (sectie 5.4)
6. **Bouw chat UI rendering** met multi-character avatars (sectie 5.5)
7. **Test alles** tegen de done checklist (sectie 9)
8. **Vraag Chris review** bij elke fase-transitie

Alles boven de dynamic context laag is al geschreven. Jij bouwt de runtime eromheen. **Succes.**

---

*Document voor: Bob (COCREATORS AI developer)*
*Auteur: Chris Bleeker (via Claude)*
*Architectuur gebaseerd op: HUB Co-framework + SoulEngine template (Co-Creators.ai)*
*Locatie van de 25 bestanden: `~/Desktop/cocreators/soul/`*
