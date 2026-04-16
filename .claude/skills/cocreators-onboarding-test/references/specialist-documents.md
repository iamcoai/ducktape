# Specialist Documents Specificatie (V2)

## Twee soorten documenten in de onboarding

### 1. Source Documents (12 stuks)
Ruwe website content, deterministisch gemapped per categorie. In `/Kennisbank/Website/`.
Gegenereerd door `POST /api/onboarding/seed-sources` uit `CompanyIntelligence.scrapeData`.

Geen AI, pure transformatie. Code: `app/src/lib/onboarding/source-document-mapper.ts`.

| # | Filename | Bron-categorie | Content |
|---|---|---|---|
| 01 | `01-bedrijf-profiel.md` | Company (homepage) | Kernpropositie, elevator pitch |
| 02 | `02-bedrijf-over-ons.md` | About (excl. /team) | Missie, visie, geschiedenis |
| 03 | `03-bedrijf-team.md` | About met /team\|/people in URL | Team, rollen |
| 04 | `04-aanbod-diensten.md` | Services | Producten, diensten |
| 05 | `05-aanbod-prijzen.md` | Pricing | Tarieven, pakketten |
| 06 | `06-aanbod-cases.md` | Portfolio (excl. reviews) | Cases, projecten |
| 07 | `07-klant-faq.md` | FAQ | Veelgestelde vragen |
| 08 | `08-klant-contact.md` | Contact | Contact, locatie |
| 09 | `09-klant-reviews.md` | Portfolio met testimonial/review/case | Testimonials |
| 10 | `10-content-blog.md` | Blog (10 meest recente) | Blog posts |
| 11 | `11-legal-documenten.md` | Legal | Terms, privacy |
| 12 | `12-overig-pagina.md` | Other | Overige content |

**Placeholder bij lege categorie** (doc altijd aanwezig):
```md
# [Categorie Titel]

> _Deze informatie is niet gevonden op de website tijdens de scrape._
> Voeg handmatig toe door dit bestand te bewerken in de kennisbank.

**Categorie:** [description]

---

_Geen bron-pagina's gevonden in deze categorie._
```

### 2. Wiki Specialist Documents (8 stuks)
AI-gesynthetiseerde analyses. In `/Wiki/Company/` (+ mirror in `/Onboarding/Analyse/`).
Gegenereerd door `POST /api/onboarding/seed-documents` (SSE, 5 rounds).

Code: `app/src/app/api/onboarding/seed-documents/route.ts` + templates in `specialist-templates-v2.ts`.

| Round | Specialist | Filename | Bronnen | Context |
|---|---|---|---|---|
| 1 | Alex | `bedrijfsprofiel.md` | 01, 02, 03 | — |
| 2 | Lisa | `brand-identity.md` | 01, 02 + brand assets | Alex |
| 2 | Sanne | `doelgroep-groei.md` | 01, 04, 09 | Alex |
| 3 | Sophie | `klantinzicht.md` | 07, 09, 08 | Alex, Sanne |
| 3 | Tom | `product-analyse.md` | 04, 06, 05 | Alex |
| 4 | Max | `sales-playbook.md` | 04, 05, 08 | Sophie, Sanne |
| 4 | Mark | `operations-handboek.md` | 02, 06, 10 | Tom, Max |
| 5 | Victor | `groei-dashboard.md` | (synthese) | alle 7 vorige |

## Specialist Templates (V2 — vaste structuur)

Elk document heeft VASTE secties. De LLM MOET deze structuur volgen.

### Alex — Bedrijfsprofiel
```
# Bedrijfsprofiel: {companyName}
## Executive Summary
## Kernactiviteit & Propositie
## Missie, Visie & Waarden
## Team & Organisatie
## Markpositie & Positionering
## Sterke Punten (uit website)
## Aandachtspunten & Gaten
## Aanbevelingen voor het AI team
```

### Lisa — Brand Identity & Communicatie
```
## Brand Essence
## Tone of Voice
## Merk Archetype
## Kernboodschap
## Visuele Identiteit
## Communicatie Do's & Don'ts
## Tagline & Slogans
## Doelgroep-aanspreking
## Aanbevelingen voor het AI team
```

### Sanne — Doelgroep, Marketing & Groei
```
## Ideale Klant (ICP)
## Klantsegmenten
## Primaire Doelgroep
## Secundaire Doelgroep
## Klant-uitspraken & Bewijs
## Groeimotor
## Actieve Kanalen
## Funnel Maturity
## North Star Metric (voorstel)
## Aanbevelingen voor het AI team
```

### Sophie — Klanten & Customer Success
```
## Top FAQ
## Klanttypen & Persona's
## Veelvoorkomende Bezwaren
## Klantreis Analyse
## Succes-verhalen Patronen
## Churn-signalen
## Customer Success Blueprint
## Upsell-kansen
## Ondersteuning (service level)
## Aanbevelingen voor het AI team
```

### Max — Sales Playbook
```
## Propositie & Value Pitch
## Prijsmodel
## Gemiddelde Dealgrootte (schatting)
## Sales Cycle
## Pipeline Stages (voorstel)
## Ideale Lead Criteria
## Pricing Objecties
## Upsell & Cross-sell
## Sales Assets op de Website
## SPIN-vragen per Stage
## Aanbevelingen voor het AI team
```

### Tom — Aanbod & Product Analyse
```
## Kernaanbod
## Product Structuur
## Complexiteit
## Aanvullende Diensten
## Use Cases & Toepassingen
## Differentiators
## Prijs-Waarde Verhouding
## Productlevenscyclus
## Support & Onderhoud
## Aanbevelingen voor het AI team
```

### Mark — Operations & Delivery
```
## Bedrijfsstructuur
## Delivery Model
## Klantreis (operationeel)
## Workflows & Processen
## Tools & Tech Stack
## Kwaliteitsborging
## Capaciteit & Schaalbaarheid
## Bottlenecks (voorspelbaar)
## Automatiseringskansen
## Aanbevelingen voor het AI team
```

### Victor — Groei, KPI's & Bottlenecks
```
## Business Snapshot
## Groei Kansen
## Operationele Bottlenecks
## Product-Markt Fit Assessment
## Brand-Product Alignment
## Kritieke KPI's (voorstel)
## North Star Metric (definitief)
## 30-60-90 Dag Actieplan
## Red Flags
## Conclusie
```

## Harde regels in de prompt

Elke specialist prompt bevat letterlijk deze constraints:

```
HARDE REGELS:
- Schrijf 1200 woorden (min 800, max 1800).
- Volg onderstaand template EXACT. Alle secties invullen.
- Gebruik ALLEEN informatie uit de bijgeleverde bron-documenten ("### Bron:" blokken).
- Citaten gebruiken: > "exacte zin" — uit [filename.md]
- Als data ontbreekt: "Niet vermeld op de website. Deze informatie moet handmatig worden aangevuld."
- NOOIT verzinnen: geen feiten, getallen, namen, cases, of producten die niet in de bronnen staan.
- NOOIT algemene industrie-kennis gebruiken. Alleen wat in de bronnen staat.
- B1 Nederlands.
- Markdown formaat.
```

## Template Fallback (bij LLM failure)

Als de LLM 2× faalt (timeout/rate-limit/5xx) wordt het template zelf opgeslagen met een header:

```
# [Document Titel]: {companyName}

> ⚠️ Dit document is automatisch gegenereerd als fallback ([reason]).
> De AI kon dit document niet volledig synthetiseren.
> Vul dit handmatig aan op basis van je website en bedrijfskennis.

---

[Template structuur met lege secties]

_Gegenereerd als template fallback — handmatig aanvullen._
```

Het document bestaat dus ALTIJD in de DB, ook bij totale LLM failure. De flow blokkeert nooit.

## Document kwaliteit checks (bij testing)

Voor elk van de 8 wiki documenten:

| Check | Methode |
|---|---|
| ≥800 woorden | DB `wordCount` |
| Volgt template secties exact | Parse h2 headers |
| Citaten met bron-filename | Regex `> ".*" — uit.*\.md` |
| Geen `{{placeholder}}` of `[TODO]` | Content scan |
| "Niet vermeld op website" in lege secties | Text search |
| Geen productnamen/feiten die niet in sources staan | Cross-check tegen `/Kennisbank/Website/*.md` |
| Actionable aanbevelingen sectie aan einde | Parse laatste sectie |
| `_generationStatus` in metadata | `success` \| `partial` \| `template-fallback` |
