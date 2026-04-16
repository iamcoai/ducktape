# COCREATORS Growth OS — Page Index + Org Preset

Last updated: 2026-04-07

This document indexes all current pages and functionality, maps the Growth Module structure to existing/missing pages, and defines the MKB (SMB) org preset with agent-to-page ownership. It is designed to be customized automatically after website scraping during onboarding, and fully editable by admin/users afterwards.

---

## 1) Current Page Index (App Router)

Total pages detected: 43

| Route | Page File | Module | Core Functionality |
| --- | --- | --- | --- |
| `/` | `app/src/app/page.tsx` | Dashboard | Global workspace overview, active agents, tasks, budgets, activity, charts. |
| `/analytics` | `app/src/app/analytics/page.tsx` | Analytics | AI usage, tokens/costs, per-model and per-agent performance. |
| `/login` | `app/src/app/login/page.tsx` | Auth | Login screen. |
| `/setup` | `app/src/app/setup/page.tsx` | Onboarding | Initial user/company setup + provider credentials. |
| `/admin` | `app/src/app/admin/page.tsx` | Admin | Provider configs, tools/plugins, user management, logs. |
| `/settings` | `app/src/app/settings/page.tsx` | Settings | User profile, API key, export/delete account. |
| `/chat` | `app/src/app/chat/page.tsx` | AI Chat | Conversations, folders, labels, search. |
| `/chat/[sessionId]` | `app/src/app/chat/[sessionId]/page.tsx` | AI Chat | Single chat session UI + tools. |
| `/inbox` | `app/src/app/inbox/page.tsx` | Work Inbox | Issues/tasks list, filters, priority/status, assignment. |
| `/inbox/[tab]` | `app/src/app/inbox/[tab]/page.tsx` | Work Inbox | Tabbed inbox view (mine/assigned/etc). |
| `/tasks/[id]` | `app/src/app/tasks/[id]/page.tsx` | Issue Detail | Issue properties, comments, docs, attachments, approvals, runs. |
| `/approvals` | `app/src/app/approvals/page.tsx` | Approvals | Pending approvals, filters, review queues. |
| `/approvals/[id]` | `app/src/app/approvals/[id]/page.tsx` | Approvals | Approval detail + decision flow. |
| `/agents` | `app/src/app/agents/page.tsx` | Agents | Agent overview, org, status. |
| `/agents/active` | `app/src/app/agents/active/page.tsx` | Agents | Active agents list. |
| `/agents/paused` | `app/src/app/agents/paused/page.tsx` | Agents | Paused agents list. |
| `/agents/error` | `app/src/app/agents/error/page.tsx` | Agents | Error agents list. |
| `/agents/all` | `app/src/app/agents/all/page.tsx` | Agents | All agents list. |
| `/agents/[id]` | `app/src/app/agents/[id]/page.tsx` | Agents | Agent profile, activity charts, permissions. |
| `/agents/[id]/runs/[runId]` | `app/src/app/agents/[id]/runs/[runId]/page.tsx` | Agents | Heartbeat run detail. |
| `/routines` | `app/src/app/routines/page.tsx` | Routines | Scheduled automation (cron) for agents. |
| `/goals` | `app/src/app/goals/page.tsx` | Goals | Goals and progress tracking. |
| `/projects` | `app/src/app/projects/page.tsx` | Projects | Project list, create, metadata. |
| `/projects/[projectId]` | `app/src/app/projects/[projectId]/page.tsx` | Projects | Project overview, milestones, members. |
| `/projects/[projectId]/board` | `app/src/app/projects/[projectId]/board/page.tsx` | Projects | Project kanban board. |
| `/projects/[projectId]/list` | `app/src/app/projects/[projectId]/list/page.tsx` | Projects | Task list view. |
| `/projects/[projectId]/calendar` | `app/src/app/projects/[projectId]/calendar/page.tsx` | Projects | Project task calendar. |
| `/projects/[projectId]/timeline` | `app/src/app/projects/[projectId]/timeline/page.tsx` | Projects | Project timeline (Gantt-style). |
| `/kanban` | `app/src/app/kanban/page.tsx` | Tasks | Global kanban board (all tasks). |
| `/calendar` | `app/src/app/calendar/page.tsx` | Calendar | Workspace calendar + scheduling. |
| `/knowledge` | `app/src/app/knowledge/page.tsx` | Knowledge | Docs, folders, editor, versioning. |
| `/contacts` | `app/src/app/contacts/page.tsx` | Contacts | People/companies, CRM links, sales/invoice ties. |
| `/employees` | `app/src/app/employees/page.tsx` | HR | Employee directory, roles, skills, contracts. |
| `/crm` | `app/src/app/crm/page.tsx` | CRM | Lead pipeline, activities, forecasting, lost reasons. |
| `/sales` | `app/src/app/sales/page.tsx` | Sales | Quotes/orders, pricing, customer data. |
| `/invoices` | `app/src/app/invoices/page.tsx` | Finance | Invoices, statuses, line items, send/print. |
| `/inventory` | `app/src/app/inventory/page.tsx` | Inventory | Products, stock moves, locations, valuations. |
| `/manufacturing` | `app/src/app/manufacturing/page.tsx` | Manufacturing | BOMs, production orders, components. |
| `/pos` | `app/src/app/pos/page.tsx` | POS | Point-of-sale flow, cart, checkout. |
| `/fleet` | `app/src/app/fleet/page.tsx` | Fleet | Vehicles, drivers, status, maintenance. |
| `/website` | `app/src/app/website/page.tsx` | Website | CMS + webshop products/categories. |
| `/email-marketing` | `app/src/app/email-marketing/page.tsx` | Marketing | Campaigns, lists, templates. |
| `/modules` | `app/src/app/modules/page.tsx` | Modules | Module catalog + enable/disable. |

---

## 2) Growth Module Structuur (Target Operating System)

This is not a menu. This is the growth operating system.

1. Dashboard
Goal: Real-time overview of what matters now.
Content: Weekly focus, biggest bottleneck, biggest opportunity, pipeline snapshot, KPI health, agent alerts, open approvals, high-impact tasks.
AI: Sets weekly priority, highlights risks, detects stagnation.

2. Groeidoelen
Goal: Direction and target definition.
Content: Revenue target, margin target, ICP, positioning, desired workstyle.
AI: Quarterly roadmap, strategic focus, risk estimate.

3. Challenges (Bottlenecks)
Goal: Make growth blockers visible.
Content: Bottleneck list, category, impact score, evidence, owner, action plan.
AI: Detects patterns, prioritizes blockers, links to KPIs.

4. KPI’s
Goal: Grip on growth.
Core metrics: Leads/week, calls/week, close rate, deal value, sales cycle, pipeline-to-lead ratio, retention.
AI: Detects anomalies, shows correlations, forecasts.

5. OKR’s
Goal: Strategy into measurable execution.
Content: Objectives, key results, progress tracking.
AI: Proposes OKRs from goals, links to projects/tasks.

6. Offer Suite
Goal: Offer optimization.
Content: Propositions, ICP per offer, pricing, transformation, deliverables, objections, proof/cases.
AI: Detects weak offers, advises pricing/positioning, ICP mismatch checks.

7. Pipeline
Goal: Sales engine.
Content: Deal stages, value, probability, next action, deal risks.
AI: Next best action, follow-up suggestions, close probability updates.

8. CRM
Goal: Relationship intelligence.
Content: Contacts, interactions, deal context, objections, lifecycle.
AI: Account insights, deal signals, relationship gaps.

9. Content Engine
Goal: Demand generation.
Content: Content pillars, buyer stages, calendar, performance, gaps, content-to-pipeline links.

10. Meetings
Goal: Structured conversations.
Content: Meeting prep, context (CRM + deal), goals, summaries, next steps.
AI: Auto summaries, action items, CRM updates.

11. Notities
Goal: Capture knowledge.
Content: Structured notes linked to customer/deal/project/strategy.
AI: Summaries, structure, insights.

12. Workflows
Goal: Build systems.
Examples: Lead → CRM → follow-up, meeting → tasks → pipeline, content → lead → call, lost deal → analysis.
AI: Proposes workflows, optimizes, automates.

13. Kwartalen
Goal: Long-term structure.
Content: Quarterly focus, strategic themes, milestones, evaluations.

14. Brand
Goal: Keep positioning sharp.
Content: Messaging, tone of voice, audience, differentiation, authority signals.
AI: Inconsistency detection, messaging improvements.

15. Value Alignment (Core Engine)
Goal: Check alignment between offer, delivery, strategy.
Output: Score (0-100), biggest friction, recommendations, tasks.

---

## 3) Coverage Map: Growth Modules vs Current Pages

| Growth Module | Status | Current Pages | Missing Pieces |
| --- | --- | --- | --- |
| Dashboard | Partial | `/` | Growth-specific KPI focus, bottleneck/opportunity panels. |
| Groeidoelen | Partial | `/goals` | Growth goal types, ICP/positioning fields, quarterly roadmap. |
| Challenges | Missing | — | Dedicated bottleneck tracker + AI linkage to KPIs. |
| KPI’s | Partial | `/analytics` | Growth KPI model, sales pipeline metrics, retention. |
| OKR’s | Missing | — | OKR model + tracking UI. |
| Offer Suite | Missing | — | Offer library, pricing/ICP alignment. |
| Pipeline | Partial | `/crm`, `/sales` | Unified pipeline dashboard + AI next action. |
| CRM | Present | `/crm`, `/contacts` | CRM is present; needs growth overlays. |
| Content Engine | Partial | `/email-marketing` | Content calendar + content-to-pipeline linkage. |
| Meetings | Partial | `/calendar` | Meeting prep, summary, CRM update flow. |
| Notities | Present | `/knowledge` | Structured note linking to CRM/deals. |
| Workflows | Partial | `/routines`, `/projects` | Business workflow builder (beyond cron). |
| Kwartalen | Missing | — | Quarterly focus + milestone tracking. |
| Brand | Partial | `/website` | Messaging/positioning management + consistency checks. |
| Value Alignment | Missing | — | Alignment scoring engine + tasks. |

---

## 4) Org Chart Preset (MKB Growth OS)

This is the default org chart template. It is created during onboarding and customized via website scrape + business profile. The hierarchy is stored via `reportsTo` and visible in the org chart.

**Board (Human Admin)**

**CEO (Orchestrator)**
- Owns strategy, prioritization, cross-team coordination.
- Uses: `/` (Dashboard), `/goals`, `/approvals`, `/analytics`.

**Direct Reports**

1. **CTO (Systems & Automation)**
   - Owns agents/tools, automation, integration.
   - Uses: `/agents`, `/admin`, `/modules`, `/routines`, `/projects`.
   - Specialists: Automation Engineer, Integratie Specialist, Data Analyst, QA Specialist.

2. **CMO (Growth & Brand)**
   - Owns demand, positioning, offers.
   - Uses: `/email-marketing`, `/website`, `/crm` (insights), `/analytics`.
   - Specialists: Content Marketeer, Ghostwriter, SEO Specialist, Performance Marketeer, Brand Strategist.

3. **CRO (Sales & Pipeline)**
   - Owns revenue pipeline and deal execution.
   - Uses: `/crm`, `/sales`, `/inbox`, `/calendar`.
   - Specialists: Sales Development Representative, Account Executive, Offerte Specialist.

4. **COO (Delivery & Ops)**
   - Owns project delivery and workflows.
   - Uses: `/projects`, `/kanban`, `/calendar`, `/routines`.
   - Specialists: Project Manager, Procesoptimalisatie Specialist.

5. **CFO (Finance)**
   - Owns invoicing, margin, cashflow.
   - Uses: `/invoices`, `/sales`, `/analytics`.
   - Specialists: Finance Controller, Debiteurenbeheer.

6. **CX/Support Lead**
   - Owns client comms and knowledge.
   - Uses: `/inbox`, `/knowledge`, `/contacts`.
   - Specialists: Customer Success Manager, Support Specialist.

7. **People/HR (optional for larger teams)**
   - Owns employees and org structure.
   - Uses: `/employees`, `/contacts`.
   - Specialists: Recruiter.

**Staff / Advisory**

- **Strategisch Consultant** (advises CEO/C-level on growth focus and risk).
- **Chief of Staff** (strategy → execution, prioritization, decision prep).

---

## 5) Agent-to-Page Ownership (Preset)

Each agent is created with explicit page/workflow ownership. This makes responsibilities clear for both humans and agent execution.

| Agent | Primary Pages | Core Workflows |
| --- | --- | --- |
| CEO | `/`, `/goals`, `/approvals`, `/analytics` | Weekly priorities, risk scanning, approvals. |
| CTO | `/agents`, `/admin`, `/modules`, `/routines` | Tooling, automation, agent reliability. |
| Automation Engineer | `/agents`, `/routines`, `/modules` | Workflow automation and agent ops. |
| Integratie Specialist | `/admin`, `/modules`, `/projects` | System and data integrations. |
| Data Analyst | `/analytics`, `/goals` | KPI analysis and forecasting. |
| QA Specialist | `/projects`, `/kanban` | QA checklists, process validation. |
| CMO | `/website`, `/email-marketing`, `/crm` | Messaging, demand gen, offer insights. |
| Content Marketeer | `/email-marketing`, `/website`, `/analytics` | Content calendar, pillar strategy, performance loops. |
| Ghostwriter | `/knowledge`, `/website`, `/email-marketing` | Longform content, founder voice assets. |
| SEO Specialist | `/website`, `/analytics` | Search strategy, on-page optimization. |
| Performance Marketeer | `/email-marketing`, `/analytics` | Campaigns, CAC/ROAS tuning. |
| Brand Strategist | `/website`, `/crm` | Positioning and messaging consistency. |
| CRO | `/crm`, `/sales`, `/calendar` | Pipeline health, next actions, closing. |
| Sales Development Representative | `/crm`, `/calendar` | Lead qualification, meeting set. |
| Account Executive | `/crm`, `/sales` | Deal execution and closing. |
| Offerte Specialist | `/sales`, `/crm` | Proposals and SOWs. |
| COO | `/projects`, `/kanban`, `/calendar` | Delivery planning, task execution. |
| Project Manager | `/projects`, `/kanban`, `/calendar` | Scope, milestones, delivery. |
| Procesoptimalisatie Specialist | `/projects`, `/routines` | Workflow optimization. |
| CFO | `/invoices`, `/sales`, `/analytics` | Revenue, margin, billing cycles. |
| Finance Controller | `/invoices`, `/analytics` | Budget, margin, cashflow. |
| Debiteurenbeheer | `/invoices` | Payment follow-up and collections. |
| CX | `/inbox`, `/knowledge`, `/contacts` | Client comms + knowledge capture. |
| Customer Success Manager | `/inbox`, `/contacts`, `/knowledge` | Onboarding and retention. |
| Support Specialist | `/inbox`, `/knowledge` | Hands-on ticket handling. |
| HR | `/employees`, `/contacts` | Team structure + staffing updates. |
| Recruiter | `/employees`, `/contacts` | Hiring and screening. |
| Strategisch Consultant | `/goals`, `/analytics`, `/projects` | Growth diagnostics, quarterly focus, risk analysis. |
| Chief of Staff | `/`, `/goals`, `/approvals` | Strategy execution, decision prep. |

---

## 6) Onboarding Customization (Website Scrape → Org + Pages)

During onboarding, the website scrape and business profile drive template customization:

1. **Website scrape** → branding + services + ICP + tone.
2. **Branch detection** (`app/src/lib/branch-templates.ts`) → domain-specific agents/docs/departments.
3. **Growth OS overlay** → adds the MKB org chart + growth page ownership.
4. **Template injection** → agent prompts and docs are filled with scraped data.
5. **Post-onboarding editability** → admin/users can adjust roles, pages, workflows.

This ensures the org template is not static: it is tailored to the company’s real offer, ICP, and positioning.

---

## 7) Admin/User Overrides

All of the above is a preset. After onboarding:

- Admin/users can edit agents, hierarchy, budgets, and permissions.
- Teams can add/remove departments and reassign page ownership.
- Growth modules can be expanded or replaced as the company matures.
