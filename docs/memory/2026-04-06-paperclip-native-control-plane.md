# Memory — 2026-04-06 — Paperclip Native Control Plane

## TL;DR

Als een nieuw gesprek begint met `continue`, dan is dit nu de actuele Paperclip-lijn:

- de Paperclip takeover is niet langer alleen blueprint, maar al deels native in COCREATORS
- Prisma heeft nu de basis control-plane modellen voor company scope, runtime state, task sessions, run events, budget incidents, company skills en execution workspaces
- `/api/paperclip/*` is voor agents, stats, heartbeat, goals, approvals, heartbeat runs, company skills, execution workspaces en budget incidents nu native Prisma-backed
- approvals hebben nu native approve, reject, revision request, resubmit en comments
- budget overschrijdingen maken nu niet alleen approvals aan, maar ook expliciete `BudgetIncident` records
- `/agents` toont nu ook heartbeat runs, company skills en execution workspaces
- `/approvals` toont nu approval discussie, revision flow en budget incidenten
- de eerstvolgende grote open tranches zijn: routines deeper parity, portability/import-export, runtime state/session parity en de laatste proxyrest volledig elimineren

## Wat nu echt native is

Backend:
- `app/src/lib/paperclip-native.ts`
- `app/src/lib/heartbeat-service.ts`
- `app/src/lib/paperclip-enrichment.ts`
- `app/src/app/api/paperclip/agents/route.ts`
- `app/src/app/api/paperclip/stats/route.ts`
- `app/src/app/api/paperclip/heartbeat/route.ts`
- `app/src/app/api/paperclip/goals/route.ts`
- `app/src/app/api/paperclip/goals/[id]/route.ts`
- `app/src/app/api/paperclip/approvals/route.ts`
- `app/src/app/api/paperclip/approvals/[id]/route.ts`
- `app/src/app/api/paperclip/approvals/[id]/approve/route.ts`
- `app/src/app/api/paperclip/approvals/[id]/reject/route.ts`
- `app/src/app/api/paperclip/approvals/[id]/revision/route.ts`
- `app/src/app/api/paperclip/approvals/[id]/resubmit/route.ts`
- `app/src/app/api/paperclip/approvals/[id]/comments/route.ts`
- `app/src/app/api/paperclip/heartbeat-runs/route.ts`
- `app/src/app/api/paperclip/heartbeat-runs/[runId]/events/route.ts`
- `app/src/app/api/paperclip/skills/route.ts`
- `app/src/app/api/paperclip/execution-workspaces/route.ts`
- `app/src/app/api/paperclip/budget-incidents/route.ts`

Frontend:
- `app/src/app/agents/page.tsx`
- `app/src/app/approvals/page.tsx`
- `app/src/app/goals/page.tsx`
- `app/src/components/dashboard/dashboard-content.tsx`

## Belangrijkste gedragsverandering

Budget governance is nu een echte native keten:

1. heartbeat spend wordt geboekt
2. agent gaat op hard stop als budget is bereikt
3. native budget policy wordt gewaarborgd
4. `budget_override_required` approval wordt aangemaakt of ververst
5. `BudgetIncident` wordt aangemaakt of bijgewerkt voor het huidige UTC-maandvenster
6. approval resolve markeert gekoppelde incidenten als resolved

Approval governance is nu ook dichter bij Paperclip:

- approve
- reject
- revision requested
- resubmit
- comment thread per approval

## Huidige gaten

Nog niet klaar:
- DB sync is uitgevoerd via `npm run db:push`
- baseline migratie staat nu in `app/prisma/migrations/20260406_paperclip_native_control_plane/migration.sql`
- Prisma migration history is gebootstrapt via `prisma migrate resolve --applied 20260406_paperclip_native_control_plane`
- `app/src/lib/paperclip.ts` bestaat nog als oude ongebruikte proxyhelper en moet uiteindelijk verdwijnen
- portability/import-export is nog niet native doorgetrokken
- routines hebben al company-scope, maar nog niet de volledige Paperclip catch-up/coalescing/issue-integratie parity
- runtime/session persistence is nog niet zo diep als in Paperclip
- budget policy beheer heeft nog geen echte UI

## Eerstvolgende logische stap

Als Chris nu `continue` zegt op de Paperclip-lijn, dan is de slimste volgende tranche:

- portability/import-export native maken
- of routines + runtime state/session parity verdiepen

Als eerst verificatie gewenst is:

- Prisma DB sync uitvoeren
- daarna de nieuwe `/api/paperclip/*` routes browsermatig smoke-testen
