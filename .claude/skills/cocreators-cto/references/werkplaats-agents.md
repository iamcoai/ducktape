# Werkplaats Agents — Paperclip op localhost:3100

## Company
- ID: `0b6d2565-145c-4c46-b85a-f9fdb84fc5eb`
- Naam: Cocreators
- Issue prefix: SOL
- Issue counter: 102 (SOL-102 is het laatst aangemaakte issue)
- Board approval required: true (hire_agent type approvals)

## Agents (9 totaal)

| Agent | ID | Role | Status |
|-------|-----|------|--------|
| CTO | `3f116741-9c5d-47ef-bee5-18bca1f07a2f` | ceo | paused |
| Product Owner | `afe666aa-4c17-40a6-8c7c-6aa41ba26611` | engineer | paused |
| Frontend Engineer | `81b8d828-bc75-4be2-af18-34a3d34bb213` | engineer | paused |
| Backend Engineer | `8bbf3712-89c0-4b29-a501-3a2b0052e604` | engineer | paused |
| Database Engineer | `21447340-0af7-4af3-9762-9b2e61130fd6` | engineer | paused |
| DevOps Engineer | `1c5f49b2-210c-43ac-81f7-6e642e885a3a` | devops | paused |
| Agent Engineer | `4a04a3de-e354-4d1f-a94b-8b6b1d61c015` | engineer | paused |
| Integration Engineer | `7f4eac42-f557-4fe7-ab01-3b2fa11ff5e2` | engineer | paused |
| QA Engineer | `18888b2a-63f4-4e9e-bd06-4a917c006b05` | qa | paused |

## Adapter Types
- `claude_local`: Runs Claude via local CLI (instructions loaded from disk)
- `claude_api`: Runs Claude via API
- `process`: CLI subprocess

## Heartbeat Flow
1. Agent krijgt heartbeat trigger (manueel of cron)
2. Paperclip checkt: enabled? paused? budget ok?
3. Atomic task checkout (1 taak per heartbeat)
4. Agent voert taak uit met tools
5. Cost event gelogd
6. Task status update (SUCCEEDED/FAILED/IN_REVIEW)
7. Budget check → pause als over limit

## Huidige Staat
- Alle agents: PAUSED (handmatig vanwege rate limiting)
- Heartbeats: DISABLED
- Reden: 9 agents op zelfde Claude Max subscription → 429 errors
- Oplossing: Trigger handmatig, 1 agent tegelijk

## Sprints Compleet
- Sprint 1: 71 issues (platform core)
- Sprint 2: 11 issues (Claw-Code integratie)
- Sprint 3: 13 issues (Smart Onboarding)
- Totaal: 95 issues, 88 done, 6 cancelled, 1 in_progress
