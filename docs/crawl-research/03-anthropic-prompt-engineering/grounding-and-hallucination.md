# 03.3 — Grounding & anti-hallucinatie

**Kort antwoord**: de huidige instructie "NOOIT verzinnen" + "Niet vermeld op de website" is een **zachte constraint** die Claude kan interpreteren. Sterkere patronen zijn: XML-gedelimiteerde bronnen, een verplichte **quotes-first** pass, **positive grounding rules** (vertel wat te DOEN, niet alleen wat NIET te doen), en **success criteria** die vergelijken met bron-IDs.

---

## Wat Anthropic zegt

Uit `prompting-best-practices`, sectie "Minimizing hallucinations in agentic coding":

```
<investigate_before_answering>
Never speculate about code you have not opened. If the user references a specific file, 
you MUST read the file before answering. Make sure to investigate and read relevant files 
BEFORE answering questions about the codebase. Never make any claims about code before 
investigating unless you are certain of the correct answer - give grounded and 
hallucination-free answers.
</investigate_before_answering>
```

Dit is de **canonieke anti-hallucinatie-instructie** van Anthropic zelf, met XML-tag wrapper. Voor onze onboarding use-case parafraseren we hem naar:

```xml
<grounding_discipline>
- Maak GEEN claims over dit bedrijf zonder expliciete grounding in <source_documents>.
- Elke inhoudelijke zin in je output moet terug te voeren zijn naar een quote uit <source_documents> OF expliciet gemarkeerd als "Niet vermeld op de website".
- Als je merkt dat je ergens algemene industrie-kennis wilt invoegen — stop, schrijf "Niet vermeld op de website" en geef 2-3 aanvulvragen.
- Gebruik geen statistiek, percentages, benchmark-cijfers, of genoemde klant-namen tenzij letterlijk in <source_documents>.
</grounding_discipline>
```

---

## Waar de huidige templates falen

Uit `app/src/lib/onboarding/specialist-templates-v2.ts` en `seed-documents/route.ts:464-482`:

1. **Negatieve formulering domineert**: "NOOIT verzinnen", "NOOIT algemene industrie-kennis". Anthropic's eigen guidance (`prompting-best-practices`):
   > **Tell Claude what to do instead of what not to do**
   > Instead of: "Do not use markdown in your response"
   > Try: "Your response should be composed of smoothly flowing prose paragraphs."
   
   Onze regels zijn 3× negatief (NOOIT × 3) en 1× positief ("Als data ontbreekt, schrijf: X"). Dit kan worden omgedraaid.

2. **Geen XML wrapping van grounding rules** — zit in de platte system prompt, niet in een `<grounding_rules>` blok dat Claude's aandacht focuseert.

3. **Fallback-zin is te specifiek** — "Niet vermeld op de website. Deze informatie moet handmatig worden aangevuld." geeft geen structuur aan wat *wel* te schrijven. Bij 5 placeholder-bronnen levert dit 5× dezelfde fallback-zin, geen bruikbare content.

4. **Geen "quotes-first" pass** — zie doc 03.2. Het overslaan van deze stap betekent Claude schrijft de hele output voordat hij de bronnen systematisch heeft gescand — hallucinatie-risico.

5. **Geen success criteria voor grounding** — het model wordt niet gevraagd post-hoc te verifiëren of elke claim een bron heeft. Doc 08.

6. **Source-IDs zijn niet gebruikt** — Claude moet in running text naar bronnen verwijzen als "uit [filename.md]". Een XML-ID system (`<document id="01-bedrijf-profiel">` + citatie `[[doc:01-bedrijf-profiel]]`) maakt dit checkable.

---

## Zes grounding-patronen, van zwak naar sterk

### Pattern 1 — Implicit only (zwak)

```
Baseer je op de website. Verzin niets.
```

Claude weet niet waar de "website" eindigt en zijn trainingskennis begint. Hallucineert vaak industrie-clichés.

### Pattern 2 — Delimited source (huidige state)

```
## JOUW BRONNEN (je mag ALLEEN deze gebruiken)

### Bron: 01-bedrijf-profiel.md

{content}
```

Beter. Markdown-delimiters zijn zichtbaar. Nog steeds: Claude kan de bron-delimiter negeren als de prompt-structuur het niet forceert.

### Pattern 3 — XML source wrapping

```xml
<source_documents>
  <document id="01-bedrijf-profiel">
    {content}
  </document>
</source_documents>
```

Anthropic-first-class pattern. Claude leert: "alles in `<document>` is input, niet instructie". Sterker dan pattern 2.

### Pattern 4 — Quote-first (doc 03.2)

Eerst quotes extracten in een aparte output blok, dan pas analyse. Elke latere claim refereert terug naar die quotes.

### Pattern 5 — Positive grounding rule

```xml
<grounding_discipline>
Elke zin in je output moet één van deze drie zijn:
(a) een directe quote (> "..."  — uit [doc_id]) of parafrase met attributie,
(b) een expliciet gemarkeerd gebrek ("Niet vermeld op de website — aanbevolen vragen: ..."),
(c) een definitorische uitleg van een framework-term die je gebruikt (bijv. "Een 'value proposition' is volgens April Dunford... ").

Andere zinnen zijn niet toegestaan.
</grounding_discipline>
```

Dit geeft Claude een *positief* decision-tree per zin: "welk van de drie is dit?". Veel krachtiger dan negatieve verboden.

### Pattern 6 — Strict absolute constraint (strongest)

Alle vijf bovenstaande plus **success criteria** die Claude zelf moet verifiëren:

```xml
<success_criteria>
Voordat je afsluit, verifieer:
- [ ] Elke sectie header is gevolgd door ≥1 zin met een quote of een expliciete "Niet vermeld" met aanbevolen vragen.
- [ ] Geen enkele sectie bevat statistieken, %-getallen, genoemde klant-namen of benchmark-cijfers die niet in <source_documents> voorkomen.
- [ ] De output bevat minimaal 5 directe citaten verdeeld over verschillende bronnen.
- [ ] Totale lengte ≥800 woorden.

Als één van deze fails, HERSCHRIJF de betreffende sectie met steviger grounding VOORDAT je de output afgeeft.
</success_criteria>
```

---

## Toepassing op specialists met dunne bronnen

Lisa, Tom en soms Mark hebben het vaakst placeholder-bronnen. Voor hen is het **positive grounding + action-on-empty pattern** essentieel:

```xml
<empty_source_handling>
Als een source document leeg is of bestaat uit placeholder-tekst ("Deze informatie is niet 
gevonden op de website"), doe NIET de volgende dingen:
- ❌ Negeer de sectie stilletjes en ga door
- ❌ Vul aan met industrie-kennis
- ❌ Schrijf alleen "Niet vermeld op de website" zonder vervolg

WEL doen:
- ✅ Schrijf "Niet vermeld op de website."
- ✅ Geef 2-3 concrete aanbevelings-vragen voor handmatige aanvulling, specifiek voor deze sectie.
  Voorbeeld voor Lisa's "Tagline & Slogans" sectie:
  "Aanbevelingen voor handmatige aanvulling:
   - Heeft het bedrijf een tagline in de e-mailhandtekeningen of marketing materiaal?
   - Staan er taglines op LinkedIn of social media profielen die niet op de website zijn?
   - Is er een interne pitch-deck met brand claims die we kunnen overnemen?"
</empty_source_handling>
```

Dit lost de "Lisa chronisch <800w" probleem op structureel: i.p.v. korter dan target, wordt de output langer-met-bruikbare-output bij dunne bronnen. Niet als vulwoord, maar als **handover-back-to-user** materiaal.

---

## Wat NIET werkt (empirisch) voor 4.6

- **ALL CAPS SCHREEUWEN** — Anthropic's 4.6 guidance: "dial back the aggressive language". "CRITICAL: NEVER..." triggert defensieve overcompensatie.
- **Heel lange negatieve lijsten** — Claude besteedt attention aan elk verbod en kan sommige overzien. 3-5 harde regels + positive framing is sterker dan 15 verboden.
- **Prefill trucs** (bv. starten met "Hier zijn de quotes: "). Op Opus 4.6 geeft last-turn prefill een 400 error. Op Sonnet 4.6 is het gedeprecateerd. Gebruik system prompt + XML output template.

---

## Checklist voor v3 templates

Voor elk van de 8 specialists moet v3 hebben:

- [ ] `<source_documents>` XML-wrapping met per-doc IDs
- [ ] `<grounding_discipline>` blok met 3-choice positive rules
- [ ] `<empty_source_handling>` met concrete aanbevelings-vragen voorbeelden per sectie
- [ ] `<success_criteria>` met checkable items
- [ ] Quotes-first intermediate blok in de output structure (`<relevant_quotes>`)
- [ ] Source-ID attributie format voor elke claim ("> quote — uit [doc_id]")

---

## Referenties

- Anthropic `prompting-best-practices` — `<investigate_before_answering>` template + negative-vs-positive framing
- Anthropic `long-context-tips` — quote-first pattern
- `app/src/app/api/onboarding/seed-documents/route.ts:464-482` — huidige zwakke grounding rules
- Doc 07 voor volledig grounding patterns overview (ditgen is over Claude-specifieke technieken; 07 gaat over architectural constraint engineering)
