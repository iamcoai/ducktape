# ODOO Exact Takeover Blueprint

Laatste update: 6 april 2026

## Doel

Dit document definieert wat per Odoo-laag en per Odoo-app EXACT moet worden overgenomen in COCREATORS, in welke volgorde, en wat als dragende afhankelijkheid geldt voor de volgende laag.

Dit document is geen inspiratiebron.

Dit document is een execution blueprint:
- wat we letterlijk uit Odoo moeten stelen
- wat eerst gebouwd moet worden
- wat pas later mag
- wat per laag als "definition of integrated" geldt

## Harde Regels

- De Odoo reference repo in `odoo-reference/` is de functionele standaard voor de business stack.
- We nemen niet alleen modellen over, maar ook:
  - businessregels
  - computed fields
  - constraints
  - state machines
  - wizard flows
  - access control
  - record rules
  - views/search/grouping/reporting
  - cron/scheduled behavior
  - cross-app bruggen
- Een app is NIET overgenomen als alleen schema, API en UI bestaan.
- Een app is pas geïntegreerd als het Odoo-gedrag end-to-end in COCREATORS werkt voor:
  - admin
  - medewerkers
  - AI agents/assistenten

## Bronnen

Belangrijkste geverifieerde Odoo-manifests en referenties:
- [crm/__manifest__.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/crm/__manifest__.py)
- [sale_management/__manifest__.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/sale_management/__manifest__.py)
- [account/__manifest__.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/account/__manifest__.py)
- [stock/__manifest__.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/stock/__manifest__.py)
- [calendar/__manifest__.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/calendar/__manifest__.py)
- [hr/__manifest__.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/hr/__manifest__.py)
- [website_sale/__manifest__.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/website_sale/__manifest__.py)
- [mrp/__manifest__.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/mrp/__manifest__.py)
- [point_of_sale/__manifest__.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/point_of_sale/__manifest__.py)
- [fleet/__manifest__.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/fleet/__manifest__.py)

## Odoo Lagenstructuur

De juiste opbouw van Odoo, vertaald naar COCREATORS:

1. Core platform
2. Mail, activity, chatter, scheduling
3. Shared master data
4. CRM
5. Sales
6. Accounting
7. Inventory
8. Calendar, HR, resource verdieping
9. Website en eCommerce
10. POS
11. Manufacturing
12. Fleet en overige specialistische modules

De regel is:
- revenue chain eerst correct: CRM -> Sales -> Accounting
- operations chain daarna: Inventory -> MRP
- channels pas bovenop de kern: Website/POS
- specialistische apps pas later

## Laag 1: Core Platform

### Odoo-basis die exact moet worden overgenomen

Vanuit `base` en aanverwante core concepten:
- `res.users`-achtig actorfundament
- company-context en multi-company-denken
- groups, access rights, record rules
- settings/config patterns
- sequence patterns
- landen, staten, talen, valuta
- archive i.p.v. hard delete
- computed/related/constrained field-denken
- menu/action/view visibility op basis van rechten

### COCREATORS takeovers

Moet hard worden gemaakt in COCREATORS:
- user/employee/contact/agent actor mapping
- uniforme rights- en policy-laag
- record-level security over business apps
- sequence service als gedeelde primitive
- company/currency/country/state master data
- archive/unarchive patroon voor alle business records

### Definition of integrated

- elk business record heeft consistente ownership en actorcontext
- admins, medewerkers en agents opereren via dezelfde permissielaag
- geen app implementeert haar eigen security-/sequence-/archive-logica los
- COCREATORS gebruikt hierbij een merge-architectuur:
  - `User` blijft de primaire platformactor uit auth/team/permissions/Open-WebUI-lijn
  - `Employee` wordt de HR-projectie van die actor
  - Odoo HR wordt dus onder de COCREATORS userlaag gehangen, niet ernaast

## Laag 2: Mail, Activity, Chatter

### Odoo-basis die exact moet worden overgenomen

Vanuit `mail` en app-integraties:
- `mail.thread`
- `mail.activity.mixin`
- followers
- message subtypes
- scheduled activities
- mark done / reschedule / next action patterns
- tracked field changes
- document timeline denken

### COCREATORS takeovers

Voor ALLE business apps:
- gedeelde activity engine
- record timeline
- comments/chatter patroon
- actor-attributed field change history
- reminder/schedule workflows
- attachments/documents gekoppeld aan records

### Definition of integrated

- CRM, Sales, Invoices, HR, Fleet, Projects en MRP gebruiken dezelfde activity/timeline-laag
- geen app heeft nog een eigen losse notitie- of taakimplementatie

## Laag 3: Shared Master Data

### A. Contacts / Partnerlaag

#### Odoo-basis die exact moet worden overgenomen

Vanuit `contacts` en `res.partner`-patronen:
- company/person in één centraal model
- parent/child structuur
- commercial partner-denken
- customer/supplier flags
- address fields
- fiscale en registratiedata
- tags/categorieën
- taal/communicatievoorkeuren

#### COCREATORS takeovers

- `Contact` als echte `res.partner` equivalent
- elke business app verwijst primair naar `Contact`
- denormalized velden alleen als snapshot, niet als waarheid
- merge/deduplicate flows op partnerniveau
- company/contact-person logica

#### Definition of integrated

- CRM, Sales, Invoices, Webshop, POS, Employees, Fleet hangen consistent aan `Contact`
- partner-sync gebeurt voorspelbaar en zonder data drift

### B. Product/Commercial Master Data

#### Odoo-basis die exact moet worden overgenomen

Nodig als fundament voor Sales, Stock, Accounting, Website, POS, MRP:
- products/product variants
- UoM
- taxes
- pricelists
- payment terms
- incoterms waar relevant
- tags, categories, templates

#### COCREATORS takeovers

- product master data als gedeelde laag
- pricing/tax/payment term services gedeeld door Sales, Account, Website, POS

#### Definition of integrated

- commerciële apps rekenen niet meer met hardcoded losse line logic
- pricing en tax komen uit gedeelde business master data

## Laag 4: CRM

### Primaire Odoo bronnen

- [crm/models/crm_lead.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/crm/models/crm_lead.py)
- [crm/wizard/crm_lead_to_opportunity.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/crm/wizard/crm_lead_to_opportunity.py)
- [crm/wizard/crm_lead_to_opportunity_mass.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/crm/wizard/crm_lead_to_opportunity_mass.py)
- [crm/wizard/crm_merge_opportunities.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/crm/wizard/crm_merge_opportunities.py)
- [crm/wizard/crm_lead_lost.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/crm/wizard/crm_lead_lost.py)
- [crm/tests/test_crm_lead_assignment.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/crm/tests/test_crm_lead_assignment.py)

### Exact overnemen

#### Model en kernvelden
- `crm.lead` als gecombineerd lead/opportunity model
- `type` = lead vs opportunity
- stages
- priority
- tags
- expected revenue
- recurring revenue / recurring plan
- assignment dates / close dates / conversion dates
- contact/partner sync fields
- won/lost state
- duplicate intelligence

#### Businessregels
- validatie rond won stages en probability
- automated probability vs manual probability
- partner matching
- duplicate detection
- convert to opportunity gedrag
- lost flows met lost reasons
- merge behavior inclusief master-selectie
- stage-driven behavior

#### Assignment engine
- sales teams
- team members
- assignment domains
- assignment quotas
- opt-out behavior
- dedupe tijdens assignment
- cron/manual assignment flows

#### UX en rapportage
- kanban/list/form behavior
- search/group/filter patterns
- forecast/reporting
- activities/meetings integration
- lead/opportunity reporting

### Definition of integrated

- CRM werkt niet als losse lead board, maar als volledige Odoo revenue-entry engine
- assignment, probability, merge, conversion en lost-flow volgen Odoo-regels
- CRM kan veilig door admin, medewerkers en agents worden gebruikt

## Laag 5: Sales

### Primaire Odoo basis

Vanuit `sale` en [sale_management/__manifest__.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/sale_management/__manifest__.py):

### Exact overnemen

#### Model en lifecycle
- quotation -> sales order lifecycle
- order states
- order line sequencing
- pricing, taxes, discounts
- validity date
- payment terms
- customer reference
- salesperson/team ownership

#### Businessregels
- editability per state
- confirm/cancel/reset patterns
- totals computation
- template-based order construction
- sales order reporting
- CRM opportunity -> quotation bridge

#### UX
- quotation views
- order views
- dashboard/reporting views
- portal/output patterns waar relevant

### Definition of integrated

- Sales is de directe executielaag van CRM opportunities
- Sales bevat Odoo-state transitions en orderline-gedrag
- geen losse custom “offerte-tool” meer

## Laag 6: Accounting / Invoicing

### Primaire Odoo basis

Vanuit [account/__manifest__.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/account/__manifest__.py):

### Exact overnemen

#### Model en lifecycle
- invoice/bill/credit note denken
- journal-based accounting structurering
- payment registration
- posting flow
- cancel/reverse patterns
- tax logic
- payment terms
- invoice sequences

#### Businessregels
- draft/post/cancel transitions
- payment registration workflow
- reconciliation-achtige flows
- customer/vendor financial behavior
- reporting views

#### Bruggen
- sales order -> invoice
- partner financial history
- portal/send flows

### Definition of integrated

- Invoices zijn financiële documenten, geen losse PDFs met totalen
- state machine, tax, payment en posting logica volgen Odoo-patronen

## Laag 7: Inventory

### Primaire Odoo basis

Vanuit [stock/__manifest__.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/stock/__manifest__.py):

### Exact overnemen

#### Model engine
- `stock.location`
- `stock.move`
- `stock.move.line`
- `stock.picking`
- picking types / operation types
- warehouses/logical locations

#### Businessregels
- reservation / availability
- receiving / delivery / transfer flows
- return wizard
- backorder behavior
- replenishment/orderpoints
- inventory adjustment
- stock forecasting

#### Rapportage
- traceability
- stock reports
- forecasted stock views

### Definition of integrated

- inventory is movement-based, niet quantity-field based
- Sales, Website, POS en MRP draaien op dezelfde stock engine

## Laag 8: Calendar, HR, Resource

### Calendar exact overnemen

Vanuit [calendar/__manifest__.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/calendar/__manifest__.py):
- events
- attendees
- recurrence
- meeting scheduling
- mail/activity integration

### HR exact overnemen

Vanuit [hr/__manifest__.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/hr/__manifest__.py):
- employee master
- departments
- jobs
- manager hierarchy
- employee public/private profile behavior
- mail/activity integration

### Resource exact overnemen

- capacity and planning primitives
- shared availability concepts gebruikt door calendar, HR, MRP en eventueel projects

### Definition of integrated

- mensen, meetings en capaciteitsinformatie zijn gedeelde services in het platform
- `Employee` is in COCREATORS geen concurrerend identiteitsmodel naast `User`
- harde COCREATORS regel:
  - nieuwe users moeten zichtbaar zijn in medewerkers
  - medewerkers met platformtoegang moeten zichtbaar zijn als users
  - HR-data verrijkt de user, vervangt hem niet

## Laag 9: Website / eCommerce

### Primaire Odoo basis

Vanuit [website_sale/__manifest__.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/website_sale/__manifest__.py):

### Exact overnemen

- catalog/category structuur
- product attributes/variants
- pricelist-aware storefront
- cart
- checkout
- delivery/payment bridging
- visitor/customer bridging
- website order -> sale order
- portal/web order behavior

### Definition of integrated

- Website/Webshop gebruikt dezelfde products, pricing, contacts, sales en accounting kern als de backoffice

## Laag 10: POS

### Primaire Odoo basis

Vanuit [point_of_sale/__manifest__.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/point_of_sale/__manifest__.py):

### Exact overnemen

- POS configuration
- sessions
- payments
- POS orders
- receipt/ticket flows
- invoice bridge
- stock coupling
- accounting coupling

### Definition of integrated

- POS is een kanaal op dezelfde business engine, geen los kassasysteem

## Laag 11: Manufacturing

### Primaire Odoo basis

Vanuit [mrp/__manifest__.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/mrp/__manifest__.py):

### Exact overnemen

- BOM
- manufacturing orders
- work orders
- work centers
- production consumption
- quantity change / split / backorder
- unbuild / scrap
- replenishment coupling

### Definition of integrated

- Manufacturing bouwt direct op Inventory, Products en Resource
- MRP mag niet eerder “af” worden verklaard dan Stock

## Laag 12: Fleet

### Primaire Odoo basis

Vanuit [fleet/__manifest__.py](/Users/christianbleeker/Desktop/cocreators/odoo-reference/addons/fleet/__manifest__.py):

### Exact overnemen

- vehicles
- contracts
- services
- odometer
- costs
- reminders
- reporting

### Definition of integrated

- Fleet gebruikt dezelfde contact/activity/employee/audit fundamenten als de rest

## Harde Buildvolgorde Voor COCREATORS

### P0 Foundations
- core security
- actor model
- activity/chatter
- contact centralisatie
- product/commercial master data

### P1 CRM
- eerst exact Odoo CRM
- inclusief assignment, probability, conversion, merge, forecast

### P2 Sales
- exact quotation/order lifecycle
- direct gekoppeld aan CRM

### P3 Accounting
- exact invoice/payment core
- gekoppeld aan Sales en Contacts

### P4 Inventory
- stock engine
- gekoppeld aan product en Sales

### P5 Calendar + HR + Resource verdieping
- gedeelde people/planning laag

### P6 Website / eCommerce
- bovenop Sales, Product, Contact, Payment

### P7 POS
- bovenop Sales + Stock + Accounting

### P8 Manufacturing
- bovenop Stock + Resource

### P9 Fleet en overige specialistische apps

## Must Steal Now

Deze onderdelen moeten als eerste 1-op-1 worden rechtgetrokken:

1. CRM assignment engine
2. CRM probability logic
3. CRM conversion wizard behavior
4. CRM merge behavior
5. partner sync rules
6. shared activity/chatter engine
7. Sales quotation/order state machine
8. invoicing state machine

## Niet Meer Toegestaan

Vanaf nu is dit expliciet fout:
- eigen business rules bedenken als Odoo ze al heeft
- een app “klaar” noemen omdat er CRUD bestaat
- channels bouwen voordat de business engine eronder klopt
- per app een aparte todo/history/audit-oplossing bouwen
- denormalized klantdata als primaire waarheid behandelen

## Gebruik

Elke implementatie- of refactor-ronde moet voortaan deze vragen beantwoorden:

1. Op welke Odoo-laag zit dit?
2. Welke Odoo modules/files zijn de reference?
3. Welke exacte businessregels nemen we over?
4. Welke gedeelde laag moet eerst kloppen?
5. Is dit nu 1-op-1 Odoo, Prisma-vertaald Odoo, of nog niet voldoende overgenomen?

Zolang die vragen niet expliciet beantwoord zijn, is het werk niet klaar.
