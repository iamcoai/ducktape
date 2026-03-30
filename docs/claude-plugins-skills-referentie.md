# Claude Desktop Plugins & Skills - Referentie

> Dit document beschrijft waar de geinstalleerde Claude Desktop (Cowork) plugins en skills op dit systeem te vinden zijn, en wat ze bevatten. Bedoeld als naslagwerk voor het Solarif-project.

---

## Locatie op schijf

Alle plugins staan in:

```
%APPDATA%\Claude\local-agent-mode-sessions\d8b306de-29dc-4210-8c96-b1418b339ff9\85ff6b99-694e-437f-909f-2eca91d9c1c7\remote_cowork_plugins\
```

Volledig pad:

```
C:\Users\Brian\AppData\Roaming\Claude\local-agent-mode-sessions\d8b306de-29dc-4210-8c96-b1418b339ff9\85ff6b99-694e-437f-909f-2eca91d9c1c7\remote_cowork_plugins\
```

De **skills-plugin** map (met o.a. docx, pdf, pptx, xlsx converters) staat in:

```
C:\Users\Brian\AppData\Roaming\Claude\local-agent-mode-sessions\skills-plugin\
```

Het `manifest.json` bestand in de `remote_cowork_plugins` map bevat de complete index van alle geinstalleerde plugins met hun ID's, namen en marketplace-info.

---

## Structuur per plugin

Elke plugin-map bevat:

```
plugin_XXXX/
  .claude-plugin/plugin.json   <- Plugin metadata en configuratie
  .mcp.json                    <- MCP server configuratie (indien van toepassing)
  CONNECTORS.md                <- Beschrijving van beschikbare integraties
  README.md                    <- Documentatie van de plugin
  skills/                      <- Map met individuele skills
    skill-naam/
      SKILL.md                 <- Skill definitie en instructies
```

---

## Overzicht van alle 15 plugins

### 1. Customer Support (`plugin_016gYcNtUWZgoKMvZSph2SYU`)

Ticket triage, escalatie-management, antwoorden opstellen, klantonderzoek en knowledge base artikelen.

**Skills:**
- `customer-escalation` - Escalatiebeheer
- `customer-research` - Klantonderzoek
- `draft-response` - Antwoorden opstellen
- `kb-article` - Knowledge base artikelen schrijven
- `ticket-triage` - Tickets sorteren en prioriteren

---

### 2. Sales (`plugin_018ZG3ERkhpTybK5wGbSZnFc`)

Prospecting, outreach, pipeline management, gesprekvoorbereiding en deal-strategie.

**Skills:**
- `account-research` - Account/bedrijfsonderzoek
- `call-prep` - Gesprekvoorbereiding
- `call-summary` - Gesprekssamenvattingen
- `competitive-intelligence` - Concurrentie-informatie
- `create-an-asset` - Sales assets maken
- `daily-briefing` - Dagelijkse briefing
- `draft-outreach` - Outreach berichten opstellen
- `forecast` - Sales forecasting
- `pipeline-review` - Pipeline analyse

---

### 3. Finance & Accounting (`plugin_019Lx8xk8i8t4ogLBPVJ2L98`)

Maandafsluiting, journaalposten, reconciliatie, financiele rapportages, variantieanalyse en SOX-audit ondersteuning.

> Let op: Geen financieel, fiscaal of audit advies. Altijd laten reviewen door gekwalificeerde financiele professionals.

**Skills:**
- `audit-support` - Audit ondersteuning
- `close-management` - Maandafsluiting beheer
- `financial-statements` - Financiele overzichten
- `journal-entry` - Journaalposten
- `journal-entry-prep` - Journaalpost voorbereiding
- `reconciliation` - Reconciliatie
- `sox-testing` - SOX compliance testen
- `variance-analysis` - Variantieanalyse

---

### 4. Productivity (`plugin_019pKuRMCBwRk8Co4y3okTjX`)

Taakbeheer, werkgeheugen en een visueel dashboard. Claude leert je mensen, projecten en terminologie kennen.

**Skills:**
- `dashboard.html` - Visueel dashboard
- `memory-management` - Werkgeheugen beheer
- `start` - Dagstart workflow
- `task-management` - Taakbeheer
- `update` - Status updates

---

### 5. Data Analyst (`plugin_01B18Lv5a55eGQDsBUN185iE`)

SQL queries, data-exploratie, visualisatie, dashboards en inzichten genereren. Werkt met elk data warehouse en SQL-dialect.

**Skills:**
- `analyze` - Data-analyse
- `build-dashboard` - Dashboard bouwen
- `create-viz` - Visualisaties maken
- `data-context-extractor` - Data context extraheren
- `data-visualization` - Data visualisatie
- `explore-data` - Data verkennen
- `sql-queries` - SQL queries
- `statistical-analysis` - Statistische analyse
- `validate-data` - Data validatie
- `write-query` - Queries schrijven

---

### 6. Design (`plugin_01CTbP8cy5K9AVqDcnZSnr8o`)

Design critique, design system beheer, UX writing, accessibility, onderzoekssynthese en developer handoff.

**Skills:**
- `accessibility-review` - Toegankelijkheidsreview
- `design-critique` - Ontwerp feedback
- `design-handoff` - Developer handoff
- `design-system` - Design system beheer
- `research-synthesis` - Onderzoekssynthese
- `user-research` - Gebruikersonderzoek
- `ux-copy` - UX teksten schrijven

---

### 7. Human Resources (`plugin_01Cg8EFmu6SF7Qcn2u32msKt`)

Recruiting, onboarding, performance management, beleid en compensatieanalyse.

**Skills:**
- `comp-analysis` - Compensatieanalyse
- `draft-offer` - Aanbiedingen opstellen
- `interview-prep` - Sollicitatiegesprek voorbereiding
- `onboarding` - Onboarding workflows
- `org-planning` - Organisatieplanning
- `people-report` - People analytics
- `performance-review` - Performance reviews
- `policy-lookup` - Beleid opzoeken
- `recruiting-pipeline` - Recruiting pipeline

---

### 8. Product Management (`plugin_01ENuzbMLc3otjiW4WUs7kbe`)

Feature specs, roadmaps, stakeholder communicatie, gebruikersonderzoek, concurrentieanalyse en product metrics.

**Skills:**
- `competitive-brief` - Concurrentieanalyse
- `metrics-review` - Metrics review
- `roadmap-update` - Roadmap bijwerken
- `sprint-planning` - Sprint planning
- `stakeholder-update` - Stakeholder updates
- `synthesize-research` - Onderzoek samenvatten
- `write-spec` - Feature specs schrijven

---

### 9. Marketing (`plugin_01F39jEBvzVKTHX2ZGDEx8zp`)

Content creatie, campagneplanning, brand voice, concurrentieanalyse en performance rapportage.

**Skills:**
- `brand-review` - Merkreview
- `campaign-plan` - Campagneplanning
- `competitive-brief` - Concurrentieanalyse
- `content-creation` - Content creatie
- `draft-content` - Content opstellen
- `email-sequence` - E-mail sequences
- `performance-report` - Performance rapportage
- `seo-audit` - SEO audit

---

### 10. Legal (`plugin_01GT8DqvCAR5JnbdhwCYY2ye`)

Contractreview, NDA-triage, compliance, juridische briefings en getemplatte antwoorden.

> Let op: Geen juridisch advies. Altijd laten verifiëren door gekwalificeerde juristen.

**Skills:**
- `brief` - Juridische briefing
- `compliance-check` - Compliance check
- `legal-response` - Juridische antwoorden
- `legal-risk-assessment` - Risicobeoordeling
- `meeting-briefing` - Vergaderbriefing
- `review-contract` - Contractreview
- `signature-request` - Ondertekeningsverzoeken
- `triage-nda` - NDA triage
- `vendor-check` - Leverancierscheck

---

### 11. Operations (`plugin_01HNUR5yFgfmprqaot5Rddyd`)

Leveranciersbeheer, procesdocumentatie, change management, capaciteitsplanning, compliance tracking en resource planning.

**Skills:**
- `capacity-plan` - Capaciteitsplanning
- `change-request` - Change requests
- `compliance-tracking` - Compliance tracking
- `process-doc` - Procesdocumentatie
- `process-optimization` - Procesoptimalisatie
- `risk-assessment` - Risicobeoordeling
- `runbook` - Runbooks opstellen
- `status-report` - Statusrapportage
- `vendor-review` - Leveranciersreview

---

### 12. Engineering (`plugin_01RAnuCvafZfGPUyv8T67WkN`)

Standups, code review, architectuurbeslissingen, incident response, debugging en technische documentatie.

**Skills:**
- `architecture` - Architectuurontwerp
- `code-review` - Code review
- `debug` - Debugging
- `deploy-checklist` - Deploy checklist
- `documentation` - Technische documentatie
- `incident-response` - Incident response
- `standup` - Standup updates
- `system-design` - Systeemontwerp
- `tech-debt` - Technische schuld
- `testing-strategy` - Teststrategie

---

### 13. Enterprise Search (`plugin_01Rt42v8BpeGfQNbXB9x5gsU`)

Zoek over alle bedrijfstools heen: e-mail, chat, documenten en wiki's.

**Skills:**
- `digest` - Informatiesamenvatting
- `knowledge-synthesis` - Kennissynthese
- `search` - Zoeken
- `search-strategy` - Zoekstrategie
- `source-management` - Bronbeheer

---

### 14. Brand Voice (`plugin_01Y6TyVX4DnqDsCoNhRuC2Pi`)

Merkidentiteit vastleggen en bewaken. Zorgt dat AI-gegenereerde content consistent is met de brand voice. Gebouwd door Tribe AI.

**Skills:**
- `brand-voice-enforcement` - Brand voice handhaving
- `discover-brand` - Merkidentiteit ontdekken
- `guideline-generation` - Richtlijnen genereren

---

### 15. Plugin Management (`plugin_016jbzs7aGBZSgBfSWhp4ToX`)

Interne plugin voor het beheren van de overige plugins.

---

## Skills-Plugin (bestandsconversie)

Naast de bovenstaande plugins is er ook de **skills-plugin** met bestandsconversie-skills:

Locatie:
```
C:\Users\Brian\AppData\Roaming\Claude\local-agent-mode-sessions\skills-plugin\
```

Bevat:
- `docx` - Word-documenten maken
- `pdf` - PDF-bestanden maken
- `pptx` - PowerPoint-presentaties maken
- `xlsx` - Excel-bestanden maken
- `schedule` - Planning/scheduling
- `skill-creator` - Custom skills aanmaken

---

## Hoe te gebruiken vanuit Solarif

Deze plugins zijn beschikbaar in de Claude Desktop app (Cowork) en Claude Code. Ze worden automatisch geladen wanneer relevant. Voorbeelden van toepassing voor Solarif:

- **Sales** skills voor klantoutreach en pipeline management
- **Marketing** skills voor content en campagnes
- **Finance** skills voor financiele analyses
- **Legal** skills voor contractreview
- **Data** skills voor data-analyse en dashboards
- **Productivity** skills voor taak- en projectbeheer
- **Design** skills voor UX en frontend werk

Om een specifieke skill te bekijken, open het `SKILL.md` bestand in de betreffende skill-map. Daar staan de exacte instructies en mogelijkheden beschreven.

---

*Laatste update: 30 maart 2026*
