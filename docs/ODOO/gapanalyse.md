# ODOO Gap Analyse

Laatste update: 6 april 2026

## Doel

Dit document vergelijkt de huidige COCREATORS-codebase met het functionele volwassenheidsniveau van Odoo in de relevante domeinen.

Dit document is:
- geen transcript
- geen claim-logboek
- geen marketing

Dit document is wel:
- een feitelijke repo-gebaseerde analyse
- een backlog-kompas voor verdere integratie
- een hulpmiddel om te bepalen waar we alleen oppervlakte hebben geraakt en waar echte productdiepte ontbreekt

## Methode

De analyse is gebaseerd op de huidige repo:
- `app/prisma/schema.prisma`
- `app/src/app/*`
- `app/src/app/api/*`
- `app/src/lib/*`
- `odoo-reference/`

Belangrijk:
- Als code en oudere documentatie conflicteren, is de code leidend.
- "Aanwezig" betekent niet "Odoo-compleet".
- Veel apps bestaan in COCREATORS al als echte domeinen, maar vaak nog als basisproduct in plaats van volledige Odoo-equivalent.

## Samenvatting

### Wat al echt aanwezig is

De volgende Odoo-geinspireerde domeinen bestaan feitelijk in de codebase:
- CRM
- Contacten
- Verkoop
- Facturen
- Voorraad
- Agenda
- Medewerkers
- E-mail Marketing
- Website
- Webshop
- Productie
- POS
- Wagenpark
- Modules

Daarnaast zijn er platformdomeinen die Odoo niet centraal heeft in deze vorm, maar die voor COCREATORS cruciaal zijn:
- AI Chat
- Admin Chat daemon
- Agents / Paperclip orchestration
- Knowledge Base
- MCP / plugins / command-tooling

### Hoofdconclusie

De Odoo-apps zijn in COCREATORS aanwezig als productoppervlak en basisdomeinen, maar in de meeste gevallen nog niet op Odoo-volwassenheidsniveau.

Het patroon is meestal:
- model aanwezig
- page aanwezig
- meerdere API routes aanwezig
- basis-CRUD en enkele workflows aanwezig
- maar nog veel missende diepte in validatie, configuratie, accounting/logistiek, wizard-flows, rapportages, bulk-acties en cross-app integratie

### Grootste structurele gap

De grootste gap is niet "de app bestaat niet".

De grootste gap is:
- te weinig functionele diepte per app
- te weinig volledige end-to-end workflows
- te weinig centrale business-regels zoals Odoo die afdwingt
- te veel basisvelden en te weinig volwassen domeinlogica

## Volwassenheidslabels

- `Sterk`: meerdere modellen/routes/pages + echte workflowlogica
- `Basis`: duidelijke app aanwezig, maar vooral CRUD + beperkte workflowdiepte
- `Oppervlakte`: UI/API aanwezig maar nog dun of fragmentarisch

## Per App

### 1. CRM

Status: `Basis`

Feitelijk aanwezig:
- `CrmLead`, `CrmStage`, `CrmLostReason`, `CrmTag`, `CrmActivity` in `schema.prisma`
- CRM pagina in `app/src/app/crm/page.tsx`
- API routes onder `app/src/app/api/crm`

Sterk:
- centrale lead-entiteit bestaat
- stages, lost reasons, tags en activities bestaan als losse modellen
- contact-koppeling is aanwezig via `contactId`
- lead naar opportunity conversieflow bestaat
- lost flow met reden en feedback bestaat
- duplicate mergeflow bestaat
- activity planning en afhandeling bestaat

Belangrijkste gaps t.o.v. Odoo:
- assignment rules
- probability automation
- forecast/pipeline intelligence
- quotation generatie vanuit CRM
- diepere validatie op lead- en contactkwaliteit

Beoordeling:
CRM is een echte app, maar nog geen Odoo-niveau CRM-engine.

### 2. Contacten

Status: `Sterk`

Feitelijk aanwezig:
- `Contact` model met company/person-hiërarchie
- centrale relaties naar CRM, invoices, sales, web orders, POS, employees
- contactenpagina en API routes

Sterk:
- duidelijke `res.partner`-richting
- self-relation voor parent/child
- meerdere apps verwijzen al naar `Contact`
- `active`-flag aanwezig

Belangrijkste gaps:
- nog niet alle domeinen zijn volledig genormaliseerd; er bestaan nog denormalized klantvelden
- merge/deduplicatie ontbreekt
- bankgegevens, payment defaults, fiscal position-achtige logica ontbreken of zijn dun
- import/export bulk tooling ontbreekt

Beoordeling:
Dit is een van de sterkere Odoo-migratierichtingen in de codebase, maar nog niet af.

### 3. Verkoop

Status: `Basis`

Feitelijk aanwezig:
- `SaleOrder`, `SaleOrderLine`, `SaleOrderSequence`
- sales page en sales API routes
- contact-koppeling aanwezig

Sterk:
- order- en line-structuur bestaat
- sequencing bestaat
- app is zichtbaar als echt domein

Belangrijkste gaps:
- offertetraject nog beperkt
- pricing/pricelist/staffelprijzen ontbreken
- fulfillment- en deliverylogica mist diepte
- marge-, korting- en template-logica ontbreken
- online acceptance / klantakkoord ontbreekt

Beoordeling:
Verkoop bestaat, maar functioneel nog op basisniveau.

### 4. Facturen

Status: `Basis`

Feitelijk aanwezig:
- `Invoice`, `InvoiceLine`, `Payment`, `InvoiceSequence`
- invoice page en invoice API routes
- contact-koppeling aanwezig

Sterk:
- factuur- en payment-entiteiten bestaan
- sequencing en status-flow zijn aanwezig

Belangrijkste gaps:
- BTW-logica nog niet volwassen
- meerdere belastingtarieven / tax totals ontbreken als volwassen model
- partial payments en reconciliation missen diepte
- credit notes / reversals zijn niet Odoo-compleet
- payment terms, reminders, PDF/mailflow, fiscal positioning ontbreken of zijn beperkt

Beoordeling:
Facturen is een echte app, maar nog ver van account.move-volwassenheid.

### 5. Voorraad

Status: `Basis`

Feitelijk aanwezig:
- `InventoryProduct`, `StockMove`, `StockLocation`
- inventory pages en routes

Sterk:
- de kernentiteiten zijn aanwezig
- stock move concept bestaat
- locatieconcept bestaat

Belangrijkste gaps:
- lot/serial tracking
- picking/packing/shipping flows
- reorder/procurement rules
- valuation methods
- inventory adjustments
- multi-warehouse diepte

Beoordeling:
Duidelijke basis, maar logistiek nog niet Odoo-diep.

### 6. Agenda

Status: `Basis`

Feitelijk aanwezig:
- `CalendarEvent`, `CalendarAttendee`
- calendar page en routes

Sterk:
- event + attendee model bestaat
- recurrence field bestaat
- organiser/attendance-relaties bestaan

Belangrijkste gaps:
- goede recurrence UI
- reminders / alarms
- drag-and-drop agenda-interactie
- res_model/res_id-achtige koppeling naar willekeurige records
- externe sync zoals Google Calendar

Beoordeling:
Sterke basisstructuur, beperkte volwassen UX/workflowlaag.

### 7. Medewerkers

Status: `Basis`

Feitelijk aanwezig:
- `Employee`, `JobPosition`, `EmployeeSkill`
- employees page en routes
- relatie met `Contact`

Sterk:
- employee als eigen domein bestaat
- skills en job position zijn al gemodelleerd
- contact-centralisatie is aanwezig

Belangrijkste gaps:
- contracten
- leave management
- timesheets
- attendance
- payroll/documenten/work schedules
- diepere auditability van medewerker-handelingen over apps heen

Beoordeling:
Beter dan alleen een simpele users-list, maar nog geen HR-suite.

### 8. E-mail Marketing

Status: `Basis`

Feitelijk aanwezig:
- `EmailCampaign`, `ContactList`, `EmailContact`, `EmailTrace`
- email marketing page en routes

Sterk:
- campaign/list/contact/trace basis is aanwezig
- segmentatie-achtige structuur bestaat

Belangrijkste gaps:
- A/B testing
- template library
- drag-drop builder
- deliverability tooling
- suppression/bounce handling
- scheduling/queue diepte
- dynamische content per segment

Beoordeling:
Domein is aanwezig, maar nog vroege productfase.

### 9. Website

Status: `Basis`

Feitelijk aanwezig:
- `WebPage`, `WebCategory`
- website page en routes
- onboarding/crawl speelt hierin mee

Sterk:
- beheersbare content-entiteiten bestaan
- website en webshop zijn niet volledig losstaand

Belangrijkste gaps:
- page builder
- menu management
- SEO tooling diepte
- redirects
- meertaligheid
- forms/blog/snippets/theme management

Beoordeling:
Aanwezig als beheerlaag, nog niet als volwassen website-CMS zoals Odoo Website.

### 10. Webshop

Status: `Basis`

Feitelijk aanwezig:
- `WebProduct`, `WebCart`, `WebCartItem`, `WebOrder`, `WebOrderSequence`
- webshop flows in `api/website/*`
- checkout route aanwezig

Sterk:
- producten, cart en orderflow bestaan
- checkout maakt echte orders aan
- contact-integratie bestaat via orderflow

Belangrijkste gaps:
- varianten/attributen
- kortingscodes
- verzendkostenlogica
- reviews
- wishlist
- recommendation/upsell diepte
- abandoned cart flows

Beoordeling:
Webshop is echt aanwezig, maar functioneel nog compact.

### 11. Productie

Status: `Oppervlakte`

Feitelijk aanwezig:
- `BillOfMaterials`, `BomLine`, `ManufacturingOrder`, `ManufacturingOrderSequence`
- manufacturing pages en routes

Sterk:
- BOM en manufacturing order concepten bestaan

Belangrijkste gaps:
- routing/work centers
- work orders
- planning/capacity
- quality checks
- scrap handling
- costing diepte
- subcontracting

Beoordeling:
Productie bestaat als basisstructuur, maar is nog dun vergeleken met Odoo MRP.

### 12. POS

Status: `Oppervlakte`

Feitelijk aanwezig:
- `PosSession`, `PosOrder`, `PosOrderLine`, `PosOrderSequence`
- POS page en routes

Sterk:
- sessie- en order-entiteiten bestaan
- basis POS transaction model is aanwezig

Belangrijkste gaps:
- echte POS configuratie
- offline gedrag
- split payments
- loyalty
- returns
- receipt/day-end rapportage
- employee assignment / device/location-diepte

Beoordeling:
Goede basisstart, nog geen echte POS-suite.

### 13. Wagenpark

Status: `Oppervlakte`

Feitelijk aanwezig:
- `Vehicle`, `VehicleLogFuel`, `VehicleLogService`
- fleet page en routes

Sterk:
- voertuigen en logs bestaan

Belangrijkste gaps:
- ownership/cost/depreciation
- contracts/leasing
- insurance/compliance
- maintenance planning diepte
- employee assignment-volwassenheid

Beoordeling:
Meer basisbeheer dan volledige fleet management.

### 14. Modules

Status: `Sterk`

Feitelijk aanwezig:
- `PlatformModule`, `ModuleVersion`
- routes voor list/create/upgrade/rollback
- `module-system.ts` met versie- en rollbacklogica

Sterk:
- dit is een van de technisch sterkere subsystemen
- duidelijke Odoo-inspiratie in module-state/versioning/inheritance

Belangrijkste gaps:
- migratie-ecosysteem nog beperkt
- dependency resolution en module-lifecycle nog niet op Odoo-niveau
- nog onvoldoende doorgetrokken naar alle klantcustomisaties

Beoordeling:
Sterk platformfundament, nog geen Odoo-volledigheid.

## Cross-App Gaps

Dit zijn de grootste gaps die bijna alle apps raken.

### 1. Centrale business-regels

Odoo is sterk omdat veel gedrag centraal en consequent is.

In COCREATORS ontbreekt nog te vaak:
- gedeelde validatieregels
- uniforme state machines
- uniforme duplicatie/archive patterns
- uniforme bulk-acties
- uniforme rapportagestructuur

### 2. Diepe auditability

Voor COCREATORS is dit extra belangrijk door users, admins en AI agents.

Huidige codebase heeft al:
- `UsageLog`
- `DocumentAuditLog`
- `SessionAuditEntry`
- `AgentActivityLog`
- `CostEvent`
- `ApprovalComment`

Maar nog niet overal:
- consistente actor-logging per domeinrecord
- duidelijke "wie deed wat wanneer" per app
- eenduidige koppeling tussen user-acties, agent-acties en business records

### 3. Contact-centralisatie is nog niet af

De richting klopt, maar is nog niet volledig afgedwongen.

Er bestaan nog denormalized velden in domeinen waar Odoo harder op `partner_id` zou leunen.

### 4. Workflowdiepte

Veel apps hebben nu:
- create
- edit
- list
- eenvoudige statusacties

Maar missen:
- wizard flows
- bulk flows
- exception handling
- configuratie per organisatie
- templates
- reporting per app

### 5. UI-volwassenheid

Veel apps zijn functionele beheerpagina's, niet volledige operator-ervaringen.

Wat vaak nog mist:
- rijkere filterpanelen
- saved views
- bulk acties
- detailpanelen met volledige context
- cross-links tussen gerelateerde records
- specialistische dashboards per app

## Prioriteiten

### Prioriteit 1: centrale integratie
- Contact-centralisatie echt afmaken
- uniforme audit logging over users + agents
- cross-app relaties beter zichtbaar maken in UI

### Prioriteit 2: financiële en commerciële diepte
- CRM
- Verkoop
- Facturen

Dit zijn de apps waar functionele diepte het snelst zakelijke waarde oplevert.

### Prioriteit 3: operationele diepte
- Voorraad
- Website/Webshop
- Agenda
- Medewerkers

### Prioriteit 4: specialistische modules
- Productie
- POS
- Wagenpark

## Eindoordeel

COCREATORS heeft de Odoo-domeinen niet "niet gebouwd".
COCREATORS heeft ze wel gebouwd, maar meestal nog als eerste productlaag in plaats van volledige domeinimplementatie.

Kort:
- de meeste apps bestaan echt
- meerdere apps hebben serieuze model- en API-fundamenten
- maar de meeste apps missen nog aanzienlijke Odoo-diepte

De juiste houding is daarom:
- niet opnieuw zeggen dat de apps "klaar" zijn
- wel erkennen dat de fundering er ligt
- en systematisch per domein de ontbrekende diepte afmaken

## Onderhoud

Werk dit document bij wanneer:
- schema’s veranderen
- app-volwassenheid aantoonbaar stijgt
- centrale integraties worden afgemaakt
- grote gaps zijn gesloten
- claims uit dit document niet meer overeenkomen met de repo
