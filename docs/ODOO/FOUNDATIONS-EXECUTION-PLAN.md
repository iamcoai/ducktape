# Foundations Execution Plan

Laatste update: 6 april 2026

## Doel

Voordat COCREATORS de Odoo-domeinen volledig kan integreren, moeten de gedeelde foundations hard worden gemaakt.

Deze foundations zorgen ervoor dat alle gestolen businessfunctionaliteit niet alleen bestaat, maar ook bruikbaar is voor:
- admins
- medewerkers
- AI agents / assistenten

Dit is een harde eis.

Een feature is niet voldoende geïntegreerd als die alleen:
- in een admin UI werkt
- of alleen via API werkt
- of alleen door een agent aangeroepen kan worden

Elke kernfunctionaliteit moet actor-breed inzetbaar zijn binnen de juiste rechten en guardrails.

## Merge-Realiteit

COCREATORS gebruikt niet één bronarchitectuur maar een merge van meerdere reference repos.

Daarom geldt voor de actorlaag:
- `User` komt primair uit de platform/auth/team/permission laag
- `Employee` komt primair uit de Odoo HR-laag
- `Contact` is de business identity laag
- `Agent` is de niet-menselijke actorlaag

Harde doelarchitectuur:
- `User` en `Employee` moeten operationeel dezelfde menselijke actor representeren
- gebruikers verschijnen onder medewerkers
- medewerkers met platformtoegang verschijnen als users
- audit, approvals, assignments en activities landen op deze gecombineerde actorlaag

## Actor Model

### 1. Admin

De admin moet:
- configureren
- overzien
- corrigeren
- goedkeuren
- uitzonderingen afhandelen

### 2. Medewerker

De medewerker moet:
- dagelijkse operationele taken kunnen uitvoeren
- records kunnen aanmaken, wijzigen, volgen en afronden
- alleen zien en doen wat past bij zijn rol

### 3. AI Agent / Assistent

De agent moet:
- context kunnen lezen
- taken kunnen uitvoeren binnen policies
- voorstellen kunnen doen
- gevoelige acties kunnen escaleren naar approval
- volledig auditbaar zijn

## Foundations Workstreams

## Workstream 1: Centrale Actorlaag

### Doel

Een consistente actorlaag over:
- `User`
- `Employee`
- `Contact`
- `Agent`

### Waarom

Odoo-functionaliteit wordt anders nooit echt gedeeld over de hele workspace.

### Te bouwen

- heldere mapping `User <-> Employee`
- heldere mapping `Employee <-> Contact`
- heldere mapping `Agent -> actor identity`
- actor metadata voor business mutaties
- actor type per event:
  - human_admin
  - human_employee
  - ai_agent
  - system
- bidirectionele `User <-> Employee` lifecycle

### Definition of done

- elk belangrijk business record kan tonen welke actor handelde
- users, employees en agents zijn niet langer losse eilanden
- actorinfo is bruikbaar in UI, API en agent tooling
- de actorlaag volgt de COCREATORS merge-realiteit in plaats van losse silo's

## Workstream 2: Uniforme Auditlaag

### Doel

Elke belangrijke businesshandeling wordt uniform gelogd.

### Minimaal te loggen

- actor type
- actor id
- action type
- target model
- target record id
- timestamp
- before/after samenvatting waar relevant
- source:
  - admin_ui
  - employee_ui
  - ai_chat
  - admin_chat
  - heartbeat
  - routine
  - api

### Definition of done

- elke kernapp heeft minimaal basale audit events
- agentacties zijn onderscheidbaar van mensacties
- admins kunnen terugzien wat medewerkers en agents hebben gedaan

## Workstream 3: Permissions En Record Rules Basis

### Doel

Elke feature moet bruikbaar zijn voor meerdere actorlagen, maar niet onbeperkt.

### Te bouwen

- role-based access per app
- action-based access per model
- record-level beperkingen waar nodig
- agent permissions los van human permissions
- approval-required policies voor gevoelige acties

### Definition of done

- admin heeft beheerrechten
- medewerkers hebben operationele rechten
- agents hebben policy-gedreven uitvoerrechten
- gevoelige mutaties kunnen worden geblokkeerd of ge-approvald

## Workstream 4: Contact-Centralisatie Voltooien

### Doel

`Contact` wordt het echte gedeelde businesscentrum.

### Te bouwen

- resterende domeinen koppelen aan `Contact`
- denormalized klantvelden minimaliseren of syncen
- merge/dedupe flows
- commerciële en operationele relaties zichtbaar maken

### Definition of done

- contactgegevens zijn centraal bruikbaar voor admin, medewerker en agent
- wijzigingen werken gecontroleerd door in meerdere apps

## Workstream 5: Shared Record UX

### Doel

Alle business apps moeten een gedeeld bedieningspatroon hebben.

### Pattern

- list view
- detail view
- activity timeline
- comments / notes
- related records
- status actions
- archive / duplicate / export waar relevant

### Definition of done

- business apps voelen coherent
- admins en medewerkers hoeven niet per app een totaal ander mental model te leren

## Workstream 6: Agent-Safe Business Operations

### Doel

AI agents moeten Odoo-functionaliteit veilig kunnen gebruiken.

### Te bouwen

- leesacties per domein
- schrijfacties per domein
- mutatiegrenzen
- approvals voor risicovolle acties
- reason/context logging
- idempotente patterns waar relevant

### Definition of done

- agents kunnen nuttige businessacties uitvoeren
- admins houden controle
- medewerkers kunnen agentoutput vertrouwen en controleren

## Actor-Eis Per Domein

Voor elk Odoo-domein dat we integreren moet voortaan deze matrix gelden:

### Admin
- configureren
- corrigeren
- overzien
- goedkeuren

### Medewerker
- uitvoeren
- bijwerken
- opvolgen
- samenwerken

### Agent
- lezen
- analyseren
- voorstellen
- uitvoeren binnen policy

Als een domein dit niet ondersteunt, is het niet volledig geïntegreerd.

## Volgorde Van Uitvoering

### Stap 1
- actor mapping hardmaken
- audit event standaard definiëren

### Stap 2
- permission basis en approval boundaries hardmaken

### Stap 3
- contact-centralisatie afronden

### Stap 4
- shared record UX patroon uitrollen

### Stap 5
- agent-safe business operations per domein toevoegen

## Waarom dit eerst moet

Zonder deze fase krijg je:
- mooie business apps die niet goed samenwerken
- admin-only functionaliteit
- medewerkerflows zonder goede logging
- agents die technisch wel kunnen muteren maar organisatorisch onveilig zijn

Deze fase voorkomt precies dat.

## Definition Of Done Voor Fase 1

Fase 1 is pas afgerond als:
- actorlagen coherent zijn
- auditability aanwezig is
- permissions basis staat
- `Contact` echt centraal werkt
- shared UX patroon staat
- agentoperaties veilig en controleerbaar zijn

Daarna kunnen CRM, Verkoop en Facturen serieus worden verdiept zonder opnieuw rommel op te bouwen.

## Eerstvolgende Uitvoering Na Deze Fase

Na foundations:
1. CRM
2. Verkoop
3. Facturen

Omdat die drie apps:
- de meeste zakelijke waarde dragen
- de meeste afhankelijkheid hebben van contact-, actor- en auditfundamenten
- de meeste cross-app integratie vragen

## Onderhoud

Werk dit document bij wanneer:
- de foundations veranderen
- actor/audit/permissions-architectuur wijzigt
- een workstream afgerond is
- een nieuwe actorlaag of policy-laag wordt toegevoegd
