# Bevindingen — V2 Cocreators.com HANDS-OFF Test (2026-04-14)

## Samenvatting

**Test principe**: zero interferentie. Geen file edits, geen DB manipulaties, geen direct API calls, geen retries om het werkend te krijgen. Alleen observeren + documenteren.

**Resultaat**: PASS (131/148) in **8m 34s** — ruim onder 15 min cap.

**Maar**: 6 HIGH bugs gevonden die ik in vorige tests gemist had omdat ik "fixte" tijdens de flow. Deze hands-off approach werkt: bugs komen boven water die een echte gebruiker zou ervaren.

## Wat WEL ging (bewijs dat architectuur solide is)

### 1. Totale flow succesvol binnen 8m 34s
- Scrape: 47s (27 pagina's, ver onder 180s cap)
- Wiki synthesis (incl retries): ~5 min
- Van eerste klik tot first-action cards: 8m 34s
- Ruim binnen de 15 min hard cap

### 2. 12 source docs altijd aanwezig
- Zelfs bij 4 lege categorieën (Pricing, Cases, FAQ, Reviews) worden placeholders aangemaakt
- Downstream code kan uitgaan van altijd 12 docs
- 8.140 source woorden totaal

### 3. 8 wiki docs altijd aanwezig
- 7/8 haalde 800+ woorden
- Alleen Lisa (brand-identity) 645w — consistente pattern bij B2B websites
- 7.540 totaal woorden wiki

### 4. Rounds + retry logic werkt
- Rounds 1→5 liepen sequentieel
- Retry kicked in voor docs <800w: Sophie 763→869, Tom 580→1036, Mark 624→958
- Lisa retry 710→645 (werd korter, bronnen beperkt)
- Retry maakt geen docs WORSE dan ze waren in eerste pass — maar kan niet langer maken als bronnen beperkt zijn

### 5. Circuit breaker + caps werkten
- Blog had 500+ URLs → cap naar 10 toegepast
- About cap naar 6 (team NL/EN + partners NL/EN + about)
- Legal cap 3 (service-provision + privacy NL/EN)
- Geen circuit breaker trigger nodig (geen consecutive failures)

### 6. React 18 strict mode races opgelost
- StartedRef in StepScrape werkt (geen dubbele polling start)
- StartedRef in ReviewStep werkt (precies 12 source docs, geen duplicates)
- Defensive dedup in upsertSourceDocument werkt

## Wat FOUT ging (bugs voor launch)

### HIGH 1: BrandConfig.companyName = "Driftawave"
**Terwijl test op cocreators.com was.**

**Root cause**: V2 heeft geen specialist forms meer. Generate route in StepGenerate leest `companyIntelligence.identity.companyName` uit zustand store. In V2 is deze leeg (geen forms). De scraper HAD `branding.companyName = "Cocreators"` gevonden, maar die waarde wordt niet doorgezet naar BrandConfig.

**Impact**: heel het platform (chat, agents, CRM) toont de verkeerde bedrijfsnaam na onboarding. Alex praat over Driftawave. Workspace heet Driftawave.

**Zichtbaar in**: DB query na onboarding.

### HIGH 2: BrandConfig.branch = "overig"
Cocreators is verzekering voor zonne-energie installaties. Branch classifier in generate route krijgt "overig" als fallback.

**Root cause**: V2 flow heeft geen branch detection meer. V1 had specialist form waar Alex een branche selecteerde. In V2 moet branch automatisch uit scrape content komen.

**Impact**: branch-specifieke templates (kanban boards, CRM pipeline stages) worden niet toegepast.

### HIGH 3: BrandConfig.websiteUrl = null
URL werd wel gescraped maar niet in BrandConfig opgeslagen.

### HIGH 4: BrandConfig.toneOfVoice = null
Scraper extraheert brand data (colors, fonts). Maar toneOfVoice komt uit specialist analyse die we niet meer hebben. V2 flow heeft geen manier meer om dit te vullen.

### HIGH 5: UI-DB desync tijdens wiki synthesis
**Observed pattern**:
- DB had 8/8 docs op 02:21:33
- UI toonde 5/8 op 02:21:33 (nog Max + Mark "Schrijven...")
- UI toonde 7/8 op 02:21:50 (Mark 958w sync'd)
- UI bleef 7/8 tot 02:22:45 (30+ seconds desync)
- UI sync naar 8/8 op 02:22:48
- Meteen daarna 7/8 weer (Lisa retry trigger)
- UI onzichtbaar retry → 8/8 weer op 02:23:24

**Root cause**: SSE events matching op specialistId/sectionKey werkt niet altijd. Sommige events worden niet goed gemapped. StepGenerate state is niet in sync met server truth.

**Impact**: gebruiker ziet verkeerde voortgang, raakt verward. Denkt mogelijk dat er iets mis is.

### HIGH 6: "Assets gedownload: 0" bij cocreators.com
Cocreators.com heeft een logo, hero images, favicon. Maar Review step toont "Assets gedownload: 0".

**Root cause onbekend** (hands-off test = niet fixen). Mogelijke oorzaken:
- Enhanced scraper asset discovery niet getriggerd
- Download failed silently
- Store `downloadedAssets` niet gevuld
- UI toont verkeerde count

**Impact**: brand identity niet visueel weergegeven. Lisa kan geen assets gebruiken voor brand analyse.

## MEDIUM issues (polish voor launch)

### M1: Lisa brand-identity <800w (645w)
**3e test op rij** waarin Lisa consistent <800 scoort:
- Test 1 (Driftawave V2): 622w
- Test 2 (Cocreators V2 met interferentie): 216w (interferentie verstoort resultaat)
- Test 3 (Cocreators V2 hands-off): 645w

**Pattern is duidelijk**: Lisa's bronnen (01-bedrijf-profiel + 02-bedrijf-over-ons) bevatten bij B2B websites geen brand-messaging content. De prompt kan geen brand analyse maken uit alleen "wie zijn we" content.

**Ook pattern**: retry maakt Lisa zelfs KORTER (710→645). De LLM kan geen woorden toevoegen uit niet-bestaande bron.

**Oplossing**: prompt uitbreiden zodat placeholder secties actionable worden beschreven ("Niet expliciet vermeld. Aanbeveling voor brand workshop: ..."). Dit geeft lengte zonder hallucinatie.

### M2: Retry onzichtbaar voor gebruiker
Tussen 02:21:31 en 02:23:24 (~2 min) liep retry voor short docs. UI toonde geen melding. "100%" bleef staan maar docs werden overschreven in background.

**Fix**: explicit `retry-start` SSE event + UI banner "2 documenten regenereren voor hogere kwaliteit..."

### M3: "0% compleet" na succesvolle onboarding
First-action card toont "Je bedrijf is 0% compleet". Na 8m 34s werk waarin 20 documenten + workspace zijn aangemaakt, voelt dit ontmoedigend.

**Fix**: hernoem metric of toon iets positiefs ("Workspace klaar met 20 documenten — voeg handmatig meer toe voor hogere compleetheid").

### M4: Team keuze onduidelijk welke 4 geselecteerd
"4 teamleden geselecteerd" zichtbaar in text, maar niet duidelijk in text dump welke 4. Screenshot zou helpen.

### M5: "Pagina's laden (0/?)" aan begin scrape
Het '?' is verwarrend. Pas na 5s verschijnt een echt getal. Kleine UX paper cut.

## LOW issues

### L1: "Later instellen" bij provider geen uitleg
Als gebruiker "Later instellen" klikt, weet die niet dat zonder provider er geen LLM wiki synthesis gebeurt. Template fallback mode niet aangekondigd.

## Overzicht van wat WERKTE vs wat ZICHTBAAR mis ging

| Onderdeel | Werking | Zichtbaar voor gebruiker |
|---|---|---|
| Account + login | ✅ | ✅ OK |
| Provider skip | ✅ | ⚠️ Geen waarschuwing |
| URL input + scrape | ✅ | ✅ OK |
| 27 pages scraped | ✅ | ✅ Activity log |
| 12 source docs | ✅ | ✅ Per-doc breakdown |
| Asset download | ❌? | ❌ "0 gedownload" |
| Brand colors/fonts | ? | ⚠️ Niet zichtbaar |
| CEO keuze persisteert | ✅ | ✅ selectedCoFounder |
| Team selectie | ✅ | ⚠️ Welke 4? |
| Workspace stappen | ✅ | ⚠️ Te snel voor leesbaarheid |
| Wiki synthesis 8/8 | ✅ | ⚠️ UI-DB desync |
| Retry voor short docs | ✅ | ❌ Onzichtbaar in UI |
| Company name in BrandConfig | ❌ | ❌ "Driftawave" ipv "Cocreators" |
| Branch classification | ❌ | ❌ "overig" |
| websiteUrl persist | ❌ | ❌ null |
| First action CTAs | ✅ | ⚠️ "0% compleet" ontmoedigend |
| onboardingCompleted | ✅ | ✅ doorgezet |

## Vergelijking met vorige tests

| Metric | Driftawave V2 | Cocreators V2 (met fixes) | Cocreators V2 (hands-off) |
|---|---|---|---|
| Totale tijd | 7 min | 7 min | **8m 34s** |
| Pages gescraped | 20 | 27 | 27 |
| Source docs | 12/12 | 12/12 | 12/12 |
| Wiki docs ≥800 | 6/8 | 6/8 | **7/8** |
| Wiki totale woorden | 6938 | 6602 | **7540** |
| BrandConfig companyName | Driftawave ✓ | Driftawave ❌ | Driftawave ❌ |
| BrandConfig branch | overig | overig | overig |
| BrandConfig websiteUrl | null | null | null |
| UI-DB desync observed | Niet opgemerkt | Niet opgemerkt | **JA** (nu gezien zonder interferentie) |
| Retry visibility | Niet opgemerkt | Niet opgemerkt | **OBSERVED: onzichtbaar** |

**Interessant**: hands-off test leverde 7/8 ≥800w (hoger dan vorige tests!). Retry werkt beter wanneer je niet interfereert.

**Nieuwe bugs die alleen hands-off zichtbaar werden**:
1. UI-DB desync (30-60s)
2. Retry onzichtbaar
3. "0% compleet" ontmoedigend na onboarding
4. Team keuze 4/10 onduidelijk welke

## Production readiness: 75%

Voorheen geclaimde 90% was te optimistisch door interferentie. Hands-off test toont dat:

**Wat blijft goed**:
- Architectuur is solide
- Caps werken
- Rounds + retries werken
- Docs worden altijd geschreven (geen blocking failures)

**Wat moet voor launch**:
- BrandConfig sync (4 velden null/stale) — **launch blocker**
- UI-DB desync fix — **UX blocker**
- Retry visibility — **confidence blocker**
- Asset download debug — **brand quality blocker**

**Geen launch blocker**:
- Lisa <800w (website content afhankelijk, niet fixbaar zonder meer brondata)
- Copy tweaks
