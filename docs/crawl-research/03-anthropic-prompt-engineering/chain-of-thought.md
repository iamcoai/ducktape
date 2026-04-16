# 03.2 — Chain-of-thought voor Sonnet 4.6

**Kort antwoord**: voor Claude 4.6+ is **adaptive thinking** de eerste-klas manier om "chain-of-thought" te doen — Claude beslist zelf wanneer en hoe diep. Manuele `<thinking>` tags zijn een **fallback** voor als je thinking uitzet of op oudere modellen draait. Voor onze synthese-specialisten ligt de winst in een **expliciete "quotes-first, dan analyse, dan output"**-stapstructuur binnen de output zelf, niet in de model-thinking-budget.

---

## Wat Anthropic zegt

Uit `prompting-best-practices` (WebFetch 2026-04-14):

> Claude Opus 4.6 and Claude Sonnet 4.6 use adaptive thinking (`thinking: {type: "adaptive"}`), where Claude dynamically decides when and how much to think. Claude calibrates its thinking based on two factors: the `effort` parameter and query complexity. Higher effort elicits more thinking, and more complex queries do the same. On easier queries that don't require thinking, the model responds directly.

En over manuele chain-of-thought (als fallback):

> **Manual CoT as a fallback.** When thinking is off, you can still encourage step-by-step reasoning by asking Claude to think through the problem. Use structured tags like `<thinking>` and `<answer>` to cleanly separate reasoning from the final output.

> **Multishot examples work with thinking.** Use `<thinking>` tags inside your few-shot examples to show Claude the reasoning pattern. It will generalize that style to its own extended thinking blocks.

Belangrijk: **voor Claude 4.6 zonder extended thinking is het model minder gevoelig voor het woord "think"** — gebruik alternatieven zoals "consider", "evaluate", "reason through":

> When extended thinking is disabled, Claude Opus 4.5 is particularly sensitive to the word "think" and its variants. Consider using alternatives like "consider," "evaluate," or "reason through" in those cases.

---

## Wanneer `<thinking>` voor onboarding specialists

### ❌ Niet nodig voor

- **Alex, Lisa, Sanne, Sophie, Tom, Max, Mark** op de taak "schrijf het wiki document". Adaptive thinking op Sonnet 4.6 medium effort regelt de reasoning intern als de taak complex is. Een expliciet `<thinking>` blok kost extra output tokens (= extra latency) zonder meetbare kwaliteitswinst bij template-gedreven synthese.

### ✅ Wel waardevol voor

- **Victor** (cross-specialist synthese). Hier is de reasoning-stap hét waardevolle werk. Expliciet prompten met een `<cross_specialist_analysis>` intermediate blok waar Victor patterns benoemt vóór hij het Groei-document schrijft. Dit is een specifieke variant van "quotes-first" — "patterns-first".

### ✅ Altijd waardevol: "quotes-first" (een soort externe CoT)

Anthropic's `long-context-tips` adviseert expliciet:

> **Ground responses in quotes**: For long document tasks, ask Claude to quote relevant parts of the documents first before carrying out its task. This helps Claude cut through the noise of the rest of the document's contents.

Voorbeeld uit hun doc:

```
Find quotes from the patient records and appointment history that are relevant 
to diagnosing the patient's reported symptoms. Place these in <quotes> tags. 
Then, based on these quotes, list all information that would help the doctor 
diagnose the patient's symptoms. Place your diagnostic information in <info> tags.
```

**Toepassing op onze specialists**:

```xml
<instructions>
Voordat je het bedrijfsprofiel schrijft, doe eerst één stap:

1. Scan <source_documents> en extract de 5-10 meest informatiedichte quotes 
   (missie-statement, propositie-zinnen, core claims, team-feiten). 
   Plaats ze in <relevant_quotes> met attributie:
   
   <relevant_quotes>
     <quote doc="01-bedrijf-profiel">"...exacte zin..."</quote>
     <quote doc="02-bedrijf-over-ons">"...exacte zin..."</quote>
   </relevant_quotes>

2. Schrijf daarna het volledige Bedrijfsprofiel-document volgens <output_template>.
   Elk inhoudelijk statement in het document moet terugverwijzen naar een quote
   uit <relevant_quotes>, of worden gemarkeerd met "Niet vermeld op de website".
</instructions>
```

**Waarom dit werkt beter dan pure `<thinking>`**:
1. De quotes zijn **hergebruikbaar** in de output zelf (als citaten), niet verborgen intermediate reasoning.
2. Het forceert een **grounding-stap** vóór synthesis (= doc 07 pattern).
3. Het is checkable post-hoc: als de quotes-blok leeg of zwak is, weten we dat de output ook zwak wordt.

---

## Adaptive thinking aanzetten op onze Vercel AI SDK call

Huidige call (seed-documents/route.ts:366):

```ts
const result = await generateText({
  model,
  system: prompt.system,
  messages: [{ role: 'user', content: prompt.user }],
  maxOutputTokens: 4000,
  temperature: 0.3,
});
```

V3 upgrade voor Sonnet 4.6 adaptive thinking via `@ai-sdk/anthropic`:

```ts
const result = await generateText({
  model,  // claude-sonnet-4-6
  system: prompt.system,
  messages: [{ role: 'user', content: prompt.user }],
  maxOutputTokens: 8000,
  temperature: 0.3,
  providerOptions: {
    anthropic: {
      thinking: { type: 'adaptive' },
      // Effort: medium default voor Sonnet 4.6
    },
  },
});
```

Voor Victor:

```ts
// Victor alleen:
providerOptions: {
  anthropic: {
    thinking: { type: 'adaptive' },
  },
},
// En pas Opus 4.6:
model: await getModelForUser(userId, 'claude-opus-4-6'),
```

**Verifieer in doc 04**: dat `@ai-sdk/anthropic@3.0.69` adaptive thinking en effort doorleidt als `providerOptions`. Anthropic's doc suggereert dat deze parameters via `thinking` en `output_config.effort` live zijn; AI SDK v6 ondersteunt ze via `providerOptions.anthropic`.

---

## Anti-patronen op 4.6

Uit de migratie-sectie van `prompting-best-practices`:

- **Niet "CRITICAL: je MOET eerst denken dan pas schrijven"** — dit overtriggerde op oudere modellen, maar 4.6 interpreteert het als aggressie en kan dan *meer* thinking doen dan nuttig.
- **Niet het woord "think" herhalen** (zie waarschuwing boven). Gebruik liever "overweeg", "evalueer", "inspecteer", "scan".
- **Geen "think step by step"** zonder structuur. Als je CoT wilt, geef expliciete stappen 1/2/3. Algemene CoT-prompts zijn zwakker voor 4.6 dan in het GPT-tijdperk.

---

## Aanbeveling per specialist

| Specialist | Adaptive thinking | `<relevant_quotes>` eerst | `<cross_patterns>` eerst |
|---|---|---|---|
| Alex | ja | ja | — |
| Lisa | ja | ja | — |
| Sanne | ja | ja | — |
| Sophie | ja | ja | — |
| Tom | ja | ja | — |
| Max | ja | ja | — |
| Mark | ja | ja | — |
| Victor | ja | — (bronnen zijn specialists zelf) | ja (cross-specialist patterns) |

---

## Referenties

- Anthropic `prompting-best-practices` — "Leverage thinking & interleaved thinking capabilities" sectie
- Anthropic `long-context-tips` — quote extraction voorbeeld
- `/claude-api` skill — adaptive thinking + effort parameter reference
- Vercel AI SDK docs — `providerOptions.anthropic.thinking` passthrough (context7)
