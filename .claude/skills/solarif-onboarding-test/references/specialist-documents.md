# Specialist Document Specificatie

## Twee Generatie Modi

### 1. Template Rendering (fallback, geen LLM)
- Bestand: `app/src/lib/onboarding/specialist-templates.ts`
- Methode: `renderSpecialistDocument(sectionKey, data, companyName)`
- Output: {{placeholder}} substitutie, ~150-200 woorden per document
- Gebruikt wanneer: geen LLM provider beschikbaar of geen scrape data

### 2. LLM Synthese (primair)
- Bestand: `app/src/lib/onboarding/deep-document-prompts.ts`
- Methode: `buildDeepDocumentPrompt(prompt, fieldData, scrapeData, allSections, companyName)`
- Output: 800-1500 woorden per document, gebaseerd op website analyse
- Gebruikt wanneer: LLM provider + scrape data beschikbaar
- Model: `anthropic/claude-sonnet-4-20250514` (of beschikbare provider)

## Document Structuren per Specialist

### Alex — Bedrijfsprofiel (`bedrijfsprofiel.md`)
- Executive Summary
- Kernactiviteit & Propositie
- Marktpositie & Concurrentie
- Aanbod Overzicht (alle producten/diensten)
- Team & Organisatie
- Missie, Visie & Waarden
- Merkidentiteit Snapshot
- Sterke Punten
- Risico's & Aandachtspunten

### Lisa — Brand Identity (`brand-identity.md`)
- Brand DNA
- Tone of Voice — Gedetailleerde Analyse (4 schalen: formeel↔informeel, serieus↔speels, zakelijk↔emotioneel, expert↔toegankelijk)
- Woordkeuze & Taalpatronen
- Merk Archetype Analyse
- Visuele Identiteit (kleur, typography, beeldtaal)
- Messaging Hiërarchie (primair, secundair, proof points)
- Communicatiekanalen & Aanwezigheid
- Brand Voice Guidelines

### Sanne — Doelgroep & Groei (`doelgroep-groei.md`)
- ICP (Primair + Secundair + Anti-ICP)
- Dominant Buying Motives (emotioneel + rationeel)
- TOFU — Top of Funnel (content, SEO, partnerships)
- MOFU — Middle of Funnel (trust builders, educatie)
- BOFU — Bottom of Funnel (CTA's, conversie paden, pricing)
- Groeikanalen
- North Star Metric & KPI Framework
- Groei Aanbevelingen

### Sophie — Klantinzicht (`klantinzicht.md`)
- Klantpersona's (met namen en psychografisch profiel)
- Emotionele Klantreis Mapping (5 fases: bewustwording → loyaliteit)
- FAQ Analyse
- Bezwaren & Objection Handling
- Testimonial & Social Proof Analyse
- Retentie & Churn Risico's
- Upsell & Cross-sell Kansen
- Customer Success Playbook

### Max — Sales Playbook (`sales-playbook.md`)
- Sales Intelligence Summary
- Aanbod & Pricing Analyse
- Pipeline Ontwerp
- SPIN Analyse (4 vraagtypen)
- Dominant Buying Motives
- Competitive Battle Cards
- Ideal Deal Profile
- Closing Technieken
- Follow-up Cadence

### Tom — Product Analyse (`product-analyse.md`)
- Aanbod Architectuur (boom)
- Kernproduct Deep Dive (wat, hoe, deliverables, pricing)
- Aanvullende Diensten
- Product-Market Fit Signalen
- Complexiteit Analyse
- Friction Points & Risico's
- Documentatie & Support Assessment
- Schaalbaarheid
- Product Roadmap Signalen

### Mark — Operations Handboek (`operations-handboek.md`)
- Operational Model
- Delivery Pipeline (end-to-end met doorlooptijd)
- Team & Rollen
- Tools & Systemen
- Proces Volwassenheid Assessment
- Capaciteitsplanning
- Kwaliteitscontrole
- Risico Management
- Schaalplan Aanbevelingen

### Victor — Groei Dashboard (`groei-dashboard.md`)
- Strategisch Overzicht
- Volwassenheids Scorecard (8 dimensies, score 1-10)
- Top 3 Groeikansen
- Top 3 Risico's
- Bottleneck Analyse
- KPI Framework (leading + lagging + blinde vlekken)
- 90-Dagen Actieplan (maand 1-2-3)
- Wat ik NIET kan bepalen

## Kwaliteitscriteria

Een goed specialist document:
1. **Citeert de website** — letterlijke zinnen met quotes
2. **Noemt specifieke namen** — producten, mensen, certificeringen
3. **Volgt de structuur** — alle headers uit de template aanwezig
4. **Is ≥800 woorden** (LLM mode)
5. **Geen placeholders** — geen `{{}}` of `[nog invullen]`
6. **Geeft actionable aanbevelingen** — concrete acties, niet alleen beschrijvingen
7. **Bouwt voort op vorige specialists** — refereert aan bevindingen van collega's
8. **Is eerlijk over grenzen** — zegt wat het NIET kan bepalen

## Opslag Locaties

Elk document wordt dubbel opgeslagen:
- `/Onboarding/Analyse/{filename}` — category: 'onboarding'
- `/Wiki/Company/{filename}` — category: 'wiki' (2x scoring boost)
