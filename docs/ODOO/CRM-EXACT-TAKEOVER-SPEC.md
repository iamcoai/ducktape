# ODOO CRM Exact Takeover Spec

Laatste update: 6 april 2026

## Doel

Dit document definieert de exacte Odoo CRM onderdelen die in COCREATORS moeten worden overgenomen voordat CRM als correct geïntegreerd mag gelden.

Primaire bronnen:
- [crm_lead.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/crm/models/crm_lead.py)
- [crm_lead_to_opportunity.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/crm/wizard/crm_lead_to_opportunity.py)
- [crm_lead_to_opportunity_mass.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/crm/wizard/crm_lead_to_opportunity_mass.py)
- [crm_merge_opportunities.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/crm/wizard/crm_merge_opportunities.py)
- [crm_lead_lost.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/crm/wizard/crm_lead_lost.py)
- [test_crm_lead_convert.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/crm/tests/test_crm_lead_convert.py)
- [test_crm_lead_merge.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/crm/tests/test_crm_lead_merge.py)
- [test_crm_lead_assignment.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/crm/tests/test_crm_lead_assignment.py)

## CRM Laagvolgorde

CRM mag alleen als exact worden doorgebouwd in deze volgorde:

1. Datamodel
2. Partner sync
3. Won/lost/probability engine
4. Duplicate detection
5. Convert wizard
6. Merge wizard
7. Assignment engine
8. Forecast/reporting
9. Activity/chatter integration
10. CRM -> Sales bridge

## 1. Datamodel

### Odoo velden/patronen die COCREATORS expliciet nodig heeft

- `type`
- `active`
- `stage_id`
- `priority`
- `tag_ids`
- `expected_revenue`
- `recurring_revenue`
- `probability`
- `automated_probability`
- `is_automated_probability`
- `date_open`
- `date_closed`
- `date_conversion`
- `date_deadline`
- `date_last_stage_update`
- `partner_id`
- `contact_name`
- `partner_name`
- `email_from`
- `email_normalized`
- `phone`
- `website`
- `lang`
- adresvelden
- `user_id`
- `team_id`
- `won_status`
- `lost_reason_id`
- meetings / activities / duplicates

### Huidige COCREATORS status

Aanwezig:
- type
- active
- stage
- priority
- revenue basis
- partner/contact basis
- userId/teamId
- wonStatus
- lostReason
- activities

Nog ontbrekend of niet Odoo-exact:
- automated probability opslag
- explicit dateConversion
- explicit dateLastStageUpdate
- normalized email duplicate logic
- isAutomatedProbability behavior

## 2. Partner Sync

### Exact Odoo gedrag

Vanuit `convert_opportunity()` en `_handle_partner_assignment()`:
- conversion linkt naar bestaande partner of maakt nieuwe aan
- partnermatching gebeurt vóór conversion wizard default
- lead/contactvelden synchroniseren met partnercontext
- partner assignment kan geforceerd worden

### Huidige COCREATORS status

- basis contact resolution aanwezig
- nog geen echte wizardgestuurde partner action `create` / `exist`
- nog geen Odoo-exact matching/normalisatie

## 3. Probability / Won-Lost

### Exact Odoo gedrag

Vanuit `_compute_probabilities()`, `_compute_is_automated_probability()`, `_compute_won_status()`:
- `automated_probability` is aparte waarheid
- `probability` volgt automatisch alleen als lead nog automated is
- handmatige probability overschrijft automated niet permanent
- won status volgt uit:
  - won = stage won + probability 100
  - lost = inactive + probability 0
  - anders pending

### Huidige COCREATORS status

- huidige scoring is custom en dus niet acceptabel als eindstand
- won/lost gedrag is deels aanwezig maar niet exact Odoo-computed

## 4. Duplicate Detection

### Exact Odoo gedrag

Vanuit `_get_lead_duplicates()` en tests:
- match op partner of normalized email
- `include_lost=False`:
  - alleen actieve leads/opportunities
  - geen won leads
  - geen archived records
- `include_lost=True`:
  - archived opportunities mogen mee
  - won opportunities niet
  - leads blijven alleen actief

### Huidige COCREATORS status

- duplicate lookup aanwezig
- nog geen normalized-email gedrag
- include_lost filtering nog niet exact genoeg

## 5. Convert Wizard

### Exact Odoo gedrag

Vanuit `crm.lead2opportunity.partner`:
- wizard default bepaalt `convert` vs `merge`
- wizard default bepaalt `create` vs `exist`
- conversion slaat `date_conversion` op
- inactive of won leads worden niet geconverteerd
- partner action wordt expliciet toegepast
- assignment/team volgt wizardinput
- `force_assignment` speelt mee

### Huidige COCREATORS status

- convert endpoint bestaat
- maar is nog geen exacte wizardvertaling

## 6. Merge Wizard

### Exact Odoo gedrag

Vanuit `_merge_opportunity()` en tests:
- min 2 records, default max 5
- head record gekozen op confidence level
- lead+lead => lead
- opportunity + anything => opportunity
- description wordt gecombineerd
- priority/max waarden behouden
- tags worden samengevoegd
- lost reason alleen in specifieke gevallen behouden
- address wordt als geheel overgenomen op basis van meest complete bron
- activities/messages/calendar events/followers worden verplaatst
- team/user overrides uit wizard

### Huidige COCREATORS status

- merge bestaat
- maar follower/message/calendar-event gedrag ontbreekt
- address/confidence/lost-reason gedrag moet nog strakker op Odoo

## 7. Assignment Engine

### Exact Odoo gedrag

Vanuit `_handle_salesmen_assignment()` en team assignment tests:
- simpele round-robin bestaat op lead batch niveau
- volledige auto-assignment zit hoger in team/member/quota/domain logic
- team members hebben assignment domains
- quota/opt-out tellen mee
- dedupe tijdens assignment telt mee

### Huidige COCREATORS status

- huidige auto-assignment is custom en dus tijdelijk/fout
- Odoo team/member assignment engine moet nog worden overgenomen

## 8. Forecast / Reporting

### Exact Odoo gedrag

Vanuit CRM reports/views:
- forecast gebruikt echte opportunity/probability data
- reporting zit in search/list/graph/pivot logica
- forecast is niet alleen een losse custom API

### Huidige COCREATORS status

- forecast endpoint bestaat
- maar is nog geen Odoo-exact report-vertaling

## 9. Activity / Meeting Integratie

### Exact Odoo gedrag

- CRM leunt op `mail.activity.mixin`
- meetings hangen aan opportunity
- scheduling/status/display fields horen bij recordgedrag

### Huidige COCREATORS status

- activity CRUD aanwezig
- nog geen volwaardige chatter/timeline/message bridge
- meetings nog niet Odoo-waardig

## 10. CRM -> Sales Bridge

### Exact Odoo gedrag

- CRM converteert naar opportunity
- Sales quotations worden daarna vanuit opportunity-context gebruikt
- geen losse shortcut als vervanging voor sales workflow

### Huidige COCREATORS status

- quotation endpoint bestaat
- nog te custom als bridge
- moet herschreven worden na exacte sales takeover

## Implementatievolgorde Vanaf Nu

1. CrmLead model uitbreiden met Odoo-essentiële velden
2. won/probability gedrag Odoo-correct maken
3. duplicate detection herschrijven op Odoo-rules
4. convert endpoint herschrijven als wizardtranspositie
5. merge gedrag verder gelijk trekken
6. assignment engine opnieuw bouwen vanuit Odoo team/member logic
7. forecast pas daarna herzien

## Harde Statusmarkering

Per onderdeel geldt voortaan:
- `EXACT`: 1-op-1 Odoo gedrag, Prisma-vertaald
- `PARTIAL`: deel aanwezig maar niet exact
- `CUSTOM`: zelfbedacht of afwijkend, dus niet acceptabel als eindstand

Actuele markering:
- datamodel: `PARTIAL`
- partner sync: `PARTIAL`
- probability: `CUSTOM`
- duplicate detection: `PARTIAL`
- convert wizard: `PARTIAL`
- merge wizard: `PARTIAL`
- assignment engine: `CUSTOM`
- forecast: `CUSTOM`
- activity integration: `PARTIAL`
- CRM -> Sales bridge: `CUSTOM`
