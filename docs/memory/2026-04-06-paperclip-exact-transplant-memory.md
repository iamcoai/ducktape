# Memory — 2026-04-06 — Paperclip Exact Transplant

## Trigger

Als Chris in een nieuw gesprek `continue 2` zegt, betekent dat niet de algemene native Paperclip-lijn.

Het betekent expliciet:

- start de **exacte Paperclip code-transplant lijn**
- gebruik donorcode letterlijk
- niet zelf opnieuw ontwerpen
- niet samenvatten als "achtig"

## Harde opdracht

Chris wil dat Paperclip open-source code zo letterlijk mogelijk in COCREATORS wordt geïntegreerd:

- frontend pages
- componenten
- flowlogica
- inbox/work-item framework
- agent flows
- approvals
- run/transcript detail
- dashboard shell
- employee chat koppeling

De instructie is expliciet:

- geen nadoen
- geen opnieuw bedenken
- geen interpretatie als er al reference code bestaat

Alleen minimale adapters zijn toegestaan voor:

- Next routing
- local UI primitives
- API shape
- types

## Wat al gedaan is

- native Prisma control-plane modellen zijn aanwezig
- `db push` is gedaan
- baseline migration is aanwezig en als applied gemarkeerd
- native `/api/paperclip/*` surface bestaat voor agents, approvals, goals, runs, events, skills, execution workspaces, budget incidents
- inbox framework basis is geïmporteerd in:
  - `app/src/lib/paperclip-inbox.ts`
  - `app/src/hooks/use-inbox-badge.ts`
  - `app/src/app/inbox/page.tsx`
- imported component basis bestaat in:
  - `app/src/components/inbox/paperclip-issue-row.tsx`
  - `app/src/components/inbox/paperclip-approval-payload.tsx`
- detailpagina’s bestaan nu voor:
  - tasks
  - runs
  - approvals
- chatdelegatie slaat nu linked work-item metadata op en toont work-item knoppen in chat

## Wat nog NIET voldoende exact is

De huidige staat is bruikbaar, maar nog niet "exact Paperclip":

- `Inbox.tsx` is nog geen letterlijke transplant van de reference file
- `Dashboard.tsx` is nog geen letterlijke transplant
- `IssueDetail.tsx` is nog geen letterlijke transplant
- `Agents.tsx` / `AgentDetail.tsx` zijn nog niet als reference transplant gedaan
- issue semantics zijn nog grotendeels gemapt op `AgentTask`

## Nieuwe werkregel voor deze lijn

Vanaf `continue 2` geldt:

1. pak de reference file letterlijk
2. kopieer die als startpunt
3. pas alleen imports, router en data adapters aan
4. laat reference flow leidend blijven

Niet toegestaan:

- een pagina opnieuw schrijven terwijl de Paperclip variant al bestaat
- eerst een simpeler COCREATORS variant maken
- opnieuw abstraheren als dat de reference structuur uitwist

## Uitvoervolgorde

De exacte volgorde voor de volgende sessie:

1. `paperclip-reference/ui/src/pages/Inbox.tsx`
2. directe dependencies daarvan
3. `paperclip-reference/ui/src/pages/ApprovalDetail.tsx`
4. `paperclip-reference/ui/src/pages/Dashboard.tsx`
5. `paperclip-reference/ui/src/pages/IssueDetail.tsx`
6. daarna pas overige pages

## PRD pointer

Bij `continue 2` moet ook gelezen worden:

- `docs/prd/2026-04-06-paperclip-exact-ui-framework-transplant-prd.md`

## Praktische uitleg

`continue` = algemene native Paperclip / agents lijn

`continue 2` = exacte Paperclip transplant lijn

## Eerstvolgende eerste actie

Als `continue 2` wordt gezegd:

- open eerst de Paperclip reference `Inbox.tsx`
- inventariseer exacte directe dependencies
- begin daarna met letterlijke transplant naar COCREATORS route `app/src/app/inbox/page.tsx`
