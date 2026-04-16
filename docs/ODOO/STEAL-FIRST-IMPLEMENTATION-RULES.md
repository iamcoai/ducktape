# STEAL-FIRST Implementation Rules

Laatste update: 6 april 2026

## Doel

COCREATORS bouwt de Odoo business stack niet door "ongeveer hetzelfde" te maken.

COCREATORS steelt de bewezen Odoo-aanpak en bouwt die in het eigen platform.

Dat betekent:
- niet improviseren als Odoo het al heeft opgelost
- niet zelf lichtere varianten verzinnen
- niet alleen de surface overnemen
- maar de echte domeinlogica, workflows, state machines en relaties jatten en integreren

## De Regel

Voor elk Odoo-domein geldt voortaan:

1. Vind exact hoe Odoo het doet in `odoo-reference/`
2. Bepaal welke modellen, flows, business rules en relaties essentieel zijn
3. Neem die aanpak zo letterlijk mogelijk over
4. Vertaal alleen wat technisch nodig is voor COCREATORS
5. Koppel daarna pas de AI-native laag eraan

Kort:
- eerst jatten
- dan integreren
- pas daarna uitbreiden

## Wat "jatten" betekent

Jatten betekent in deze context:
- dezelfde domeinstructuur overnemen
- dezelfde relationele logica overnemen
- dezelfde lifecycle en state transitions overnemen
- dezelfde user workflows overnemen
- dezelfde configuratiepatronen overnemen
- dezelfde businessregels overnemen

Niet alleen:
- veldnamen kopiëren
- een tabel maken
- een pagina namaken

Maar juist:
- de echte werking overnemen

## Wat niet meer mag

Vanaf nu is dit expliciet niet toegestaan:

- een domein "bouwen" met alleen basis CRUD
- een Odoo-app reduceren tot 10% van de echte functionele diepte
- zelf businesslogica verzinnen als Odoo al een bewezen patroon heeft
- losse appjes maken die niet centraal geïntegreerd zijn
- UI eerder afmaken dan domeinlogica
- een feature "done" noemen als alleen surface aanwezig is

## Prioriteitsvolgorde per feature

Bij elk werk aan een Odoo-domein:

1. Reference check in `odoo-reference/`
2. Exacte mapping van Odoo -> COCREATORS
3. Gap vaststellen
4. Odoo-patroon overnemen
5. Integreren in Prisma / Next.js / API / UI
6. Cross-app koppelingen aanbrengen
7. Audit / permissions / actor logging koppelen
8. AI-native integratie toevoegen
9. Docs en skills bijwerken

## Odoo-domeinen die steal-first behandeld moeten worden

- `res.partner` -> Contacten
- `crm.lead` -> CRM
- `sale.order` -> Verkoop
- `account.move` en gerelateerde accounting flows -> Facturen
- `stock.*` -> Voorraad
- `calendar.event` -> Agenda
- `hr.employee` -> Medewerkers
- `mass_mailing` -> E-mail Marketing
- `website.*` -> Website
- `website_sale.*` -> Webshop
- `mrp.*` -> Productie
- `pos.*` -> Kassa
- `fleet.*` -> Wagenpark
- `ir.module_module` en aanverwante patronen -> Modules / customization

## Alleen aanpassen waar COCREATORS technisch afwijkt

Toegestane aanpassingen:
- vertaling naar Prisma in plaats van Odoo ORM
- vertaling naar Next.js routes/pages/components
- vertaling naar TypeScript
- integratie met COCREATORS auth, permissions, audit, agents en knowledge
- vereenvoudiging alleen als het expliciet een bewuste productbeslissing is en niet uit gemak

Niet toegestaan:
- vereenvoudigen uit luiheid
- essentiële businesslogica overslaan
- volwassen flows afzwakken omdat de eerste versie "wel genoeg" lijkt

## AI-native laag komt NA de business stack

De AI-native laag is geen vervanging voor een volwassen business stack.

Volgorde:
- eerst correcte businessfundering
- daarna AI erop

Dus:
- eerst Odoo-diepte
- dan chat, knowledge, agents, approvals, routines

## Definition Of Done

Een Odoo-feature is in COCREATORS pas af als:
- de Odoo-kernlogica echt is overgenomen
- de feature geïntegreerd is met andere apps
- de feature auditbaar is
- de feature permissions respecteert
- de feature door admins en eindgebruikers bruikbaar is
- de AI-native laag er veilig op kan werken

## Samenvatting

COCREATORS kopieert Odoo niet half.
COCREATORS jat de business stack volledig en bouwt die in het platform.

De standaard vanaf nu is:
- steal first
- integrate completely
- extend with AI
