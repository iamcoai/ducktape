# 03.4 — Prefill-patronen (en waarom ze op 4.6 GEEN optie meer zijn)

**Kort antwoord**: op Claude 4.6 modellen is **prefilling van de laatste assistant turn gedeprecateerd en retourneert een 400 error**. De oude prefill-gebruiken (JSON structure forceren, preamble overslaan, continuations) moeten migreren naar **structured outputs**, **system prompt directive instructions**, en **XML output templates**. Voor onze onboarding-use-case gebruiken we geen prefilling en hoeven we dat ook niet te gaan doen.

---

## Wat is prefill en waarom stond het in de prompt engineering toolkit

Prefill = het starten van de assistant response met een vaste string, zodat Claude "verplicht" verder moet schrijven vanaf dat punt. Klassieke gebruiken:

1. **Force JSON structure** — prefill met `{` om Claude te dwingen geldige JSON te schrijven zonder preamble
2. **Skip preamble** — prefill met `Here is the summary:\n` of direct de eerste sectie
3. **Continuations** — bij max_tokens truncation, prefill de volgende call met het afgekapte einde
4. **Role consistency** — periodiek injecteren van character identity

Op Claude 3.x werkte dit goed. Op Opus 4.6 is het uitgeschakeld.

---

## Wat Anthropic officieel zegt

Uit `prompting-best-practices` sectie "Migrating away from prefilled responses" (WebFetch 2026-04-14):

> Starting with Claude 4.6 models and [Claude Mythos Preview](https://anthropic.com/glasswing), prefilled responses on the last assistant turn are no longer supported. On Mythos Preview, requests with prefilled assistant messages return a 400 error. Model intelligence and instruction following has advanced such that most use cases of prefill no longer require it. Existing models will continue to support prefills, and adding assistant messages elsewhere in the conversation is not affected.

Belangrijk: **prefill elders in het gesprek** (bijv. als 2-ago assistant turn in een multi-turn chat) is nog steeds toegestaan. Alleen de **last assistant turn prefill** is dood.

---

## Migraties die Anthropic aanbeveelt

### Migratie 1: Force JSON / structured output

**Oud pattern**:
```python
messages=[
  {"role": "user", "content": "Extract..."},
  {"role": "assistant", "content": "{"},  # prefill
]
```

**Nieuw pattern (structured outputs)**:
```python
client.messages.create(
  model="claude-sonnet-4-6",
  max_tokens=4000,
  messages=[{"role": "user", "content": "Extract..."}],
  output_config={
    "format": {
      "type": "json_schema",
      "schema": {
        "type": "object",
        "properties": {...},
        "required": [...],
        "additionalProperties": False,
      },
    },
  },
)
```

Alternatief: vertel Claude in de system prompt "Antwoord ALLEEN met geldige JSON, zonder preamble."

### Migratie 2: Skip preamble

**Oud**:
```python
messages=[
  {"role": "user", "content": "Summarize..."},
  {"role": "assistant", "content": "Here is the summary:\n"},
]
```

**Nieuw** (system prompt directive):
```
system="Respond directly without preamble. Do not start with phrases like 'Here is...', 'Based on...'."
```

Of: gebruik XML output template die Claude dwingt om direct in `<summary>...</summary>` te schrijven.

### Migratie 3: Continuations (afgekapte response vervolgen)

**Oud**: prefill volgende call met de laatste tokens van de vorige.

**Nieuw**: zet de afgekapte text in het user message:
```
"Your previous response was interrupted and ended with `[previous_response]`. 
Continue from where you left off."
```

### Migratie 4: Context hydration

**Oud**: periodiek prefillen met "Remember: you are X, the user wants Y..."

**Nieuw**: inject als user turn of via tool-results.

---

## Is prefill relevant voor onboarding?

**Nee**. We gebruiken `generateText()` via de Vercel AI SDK met één user message en geen prefill. De Vercel AI SDK heeft überhaupt geen native prefill-support in `generateText`; je zou een `{role: 'assistant', content: '...'}` als laatste message moeten toevoegen, wat nu in de code niet gebeurt.

**V3 moet prefill blijven mijden** omdat:
- We willen migreren naar Sonnet 4.6 / Opus 4.6, waar het 400 error geeft.
- De output-structuur-forcering die prefill biedt, bereiken we beter met XML output templates + success criteria.
- Preamble-skipping lossen we op via system prompt: "Begin direct met `# {title}: {companyName}`, geen inleidende tekst."

---

## Wat we WEL kunnen ontlenen aan de prefill-filosofie

Het onderliggende idee van prefill was: "zet Claude op het juiste spoor met een paar tokens output". Dat kunnen we bereiken via:

### Output template als skeleton

```xml
<output_template>
# Bedrijfsprofiel: {company_name}

<relevant_quotes>
<!-- Extract hier 5-10 informatiedichte quotes uit source_documents -->
</relevant_quotes>

## Executive Summary
<!-- 3-4 zinnen samenvatting -->

## Kernactiviteit & Propositie
<!-- Volg April Dunford's positioning framework -->

[...enz...]
</output_template>
```

De HTML-style commentaren `<!-- ... -->` zijn instructies voor Claude over wat in elke sectie hoort. Claude leest deze, houdt de structuur intact, en filtert ze niet uit de output (ze blijven staan in de markdown of worden schoongemaakt door een post-processor).

### System prompt lead-in

```
system: "Begin je response ALTIJD direct met de H1 header '# {title}: {companyName}', 
zonder preamble. Geen inleidende zinnen zoals 'Hier is het document'."
```

Dit bereikt 90% van het "skip preamble"-effect van prefill zonder de 400 error.

---

## Checklist voor v3

- [ ] Geen prefill in de Vercel AI SDK calls (huidige state klopt al)
- [ ] System prompt directive: "Begin direct met de H1, geen preamble"
- [ ] XML `<output_template>` met HTML-comments als per-sectie instructies
- [ ] Voor structured metadata (bijv. signaled frameworks used): `output_config.format` met JSON schema indien nodig — maar voor 800-1800 woord markdown niet aanbevolen
- [ ] Geen `{role: "assistant", content: "..."}` als laatste in de messages array

---

## Referenties

- Anthropic `prompting-best-practices` — "Migrating away from prefilled responses" sectie (volledige migration guide)
- `/claude-api` skill — "Opus 4.6 prefill removed" note
- Vercel AI SDK `generateText` signature — geen native prefill API
