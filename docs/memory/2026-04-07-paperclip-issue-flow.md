# 2026-04-07-paperclip-issue-flow

## context
- Verder gegaan met de Paperclip issue-detail integratie in Cocreators.
- Focus: ontbrekende API routes, documenten/attachments/comments/labels/approvals, live runs, en lokale opslag.
- Prisma schema uitgebreid om issue-approval links + document/attachment relaties correct te modelleren.

## wat af is
- Volledige set issue-detail API endpoints gebouwd (comments, documents + revisions + restore, attachments upload/list/content/delete, labels CRUD, approvals list, activity, runs, live/active runs, heartbeat run cancel).
- Lokale attachment storage toegevoegd met content-type filtering + max size (10MB).
- Issue detail GET/PATCH response genormaliseerd met labels, documenten, legacy plan extraction, workspace info.
- UI fixes: `Collapsible` component toegevoegd, `TabsList` variant ondersteund, Popover `disablePortal`, IssueProperties input/button imports + typed handlers.
- Prisma schema gefikst met relation names + new `IssueApprovalLink`.
- DB sync + Prisma client regenerate uitgevoerd (`npx prisma db push`).
- Typecheck geslaagd (`npx tsc --noEmit`).
- Password reset voor `info@co-creatie.ai` naar `Cocreators-Testing-2026!`.

## wat nog open staat
- Eventuele verdere Paperclip flows (issue approvals linken/ontlinken, activity logs aanmaken) zijn nog minimalistisch.
- Execution workspace preference velden worden nog niet persist (geen AgentTask velden).
- Issue list API blijft nog task-based (`/api/tasks`) i.p.v. company issue list filters.
- Eventuele UI polish voor inbox/companies select blijft open.

## volgende stap
- Als nodig: issue approvals link/unlink endpoints + activity logging uitwerken.
- Overweeg AgentTask velden voor executionWorkspacePreference/settings als dit productmatig gewenst is.
- End-to-end flow testen in UI met attachments/documents/comments.

## relevante bestanden
- `app/prisma/schema.prisma`
- `app/src/app/api/issues/[id]/route.ts`
- `app/src/app/api/issues/[id]/comments/route.ts`
- `app/src/app/api/issues/[id]/documents/**`
- `app/src/app/api/issues/[id]/attachments/route.ts`
- `app/src/app/api/companies/[companyId]/issues/[issueId]/attachments/route.ts`
- `app/src/app/api/attachments/[id]/**`
- `app/src/app/api/issues/[id]/activity|runs|live-runs|active-run/route.ts`
- `app/src/app/api/companies/[companyId]/labels/route.ts`
- `app/src/app/api/labels/[id]/route.ts`
- `app/src/app/api/heartbeat-runs/[runId]/cancel/route.ts`
- `app/src/components/ui/collapsible.tsx`
- `app/src/components/ui/tabs.tsx`
- `app/src/components/ui/popover.tsx`
- `app/src/components/IssueProperties.tsx`
- `app/src/lib/issue-attachments.ts`
- `app/src/lib/issue-attachment-types.ts`
- `app/src/lib/issue-documents.ts`
