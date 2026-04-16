---
name: odoo-reference
description: Odoo ERP architectuur patterns — module systeem, ORM, security, migratie. Gebruik bij ELKE feature die te maken heeft met klant-customisatie, permissies, plugin systeem, backup/restore, of module-achtige extensies.
version: 1.0.0
---

# Odoo Reference — Architectuur Patterns voor COCREATORS

## Wanneer gebruiken
- Klant-customisatie features bouwen (agents, knowledge, projecten aanpassen)
- Permission/sandbox systeem uitbreiden
- Plugin/module systeem ontwerpen
- Backup/restore/rollback implementeren
- Migratie scripts schrijven
- Access control patterns nodig

## Repo locatie
`odoo-reference/` — Odoo 18.0, 46.632 bestanden, shallow clone

## De 5 patronen die we jatten

### 1. Module Manifest Pattern
Elke Odoo "app" is een mapje met een `__manifest__.py` die ALLES declareert: naam, versie, dependencies, security, data files, hooks.

**Hoe wij dit gebruiken:** Elke klant-customisatie wordt een manifest entry in de database. Agent configs, knowledge sets, project templates — allemaal met versie, dependencies, en rollback mogelijkheid.

**Reference:** `odoo-reference/addons/sale/__manifest__.py`

**COCREATORS equivalent:** `ClientSandboxConfig` + `AgentCheckpoint` + Plugin model

### 2. Inheritance Without Breaking (_inherit)
Odoo modules extenden bestaande models zonder het origineel te wijzigen. `_inherit = 'sale.order'` voegt velden/methodes toe aan het bestaande model.

**Hoe wij dit gebruiken:** Klant "extend" een agent template van ons. Het origineel (ons template) blijft intact. Klant's wijzigingen zijn een laag erboven. Rollback = laag verwijderen.

**Reference:** `odoo-reference/addons/sale/models/sale_order.py` (zoek `_inherit`)

### 3. CSV-Based Access Control
Odoo definieert rechten in `ir.model.access.csv` — per model, per groep, CRUD booleans. Geen hardcoded if-statements.

**Format:**
```csv
"id","name","model_id:id","group_id:id","perm_read","perm_write","perm_create","perm_unlink"
"access_agent_user","agent user","model_agent","group_user",1,0,0,0
"access_agent_admin","agent admin","model_agent","group_admin",1,1,1,1
```

**Hoe wij dit gebruiken:** `ClientSandboxConfig.allowedTools` + `AccessGrant` tabel. Per klant configureerbaar welke tools/models ze mogen gebruiken.

**Reference:** `odoo-reference/addons/sale/security/ir.model.access.csv`

**COCREATORS equivalent:** `permission-policy.ts` + `AccessGrant` model

### 4. Migration Scripts (Pre/Post/End)
Odoo modules hebben `migrations/{version}/pre-*.py` en `post-*.py` scripts die draaien bij upgrades.

**Executie volgorde:**
1. `pre-migrate` — schema wijzigingen VOOR model init
2. Model init — tabellen aanmaken
3. `post-migrate` — data conversies NA model init
4. `end-migrate` — cross-module validatie NA ALLE modules

**Hoe wij dit gebruiken:** `AgentCheckpoint` before/after state + rollback. Bij platform updates: migratie scripts die klant-data converteren zonder verlies.

**Reference:** `odoo-reference/odoo/modules/migration.py`

### 5. Database Backup/Restore
Odoo dumpt naar ZIP: `dump.sql` + `manifest.json` (versies van alle modules) + `filestore/`. Restore valideert manifest en herstelt alles.

**Hoe wij dit gebruiken:** Platform backup = SQLite dump + knowledge files + agent configs + checkpoint history. Manifest met versie-info zodat restore weet welke migraties nodig zijn.

**Reference:** `odoo-reference/odoo/service/db.py` (lines 279-383)

## Security Chain (4 lagen, jatten we allemaal)

```
Laag 1: Model ACL (ir.model.access.csv)
  → Wie mag CRUD op welk model?
  → COCREATORS: permission-policy.ts tool requirements

Laag 2: Record Rules (ir.rule met domain filters)
  → Welke records mag je zien? (bv. alleen je eigen)
  → COCREATORS: AccessGrant per resource

Laag 3: Field Groups (per veld wie het mag zien)
  → Gevoelige velden verbergen per rol
  → COCREATORS: ClientSandboxConfig.blockedTools

Laag 4: Safe Eval (sandboxed code execution)
  → Geen imports, geen __dunder__, bytecode whitelist
  → COCREATORS: agent tool whitelist + permission modes
```

## Dependency Graph (hoe Odoo modules laadt)

```
Phase 0: base (altijd eerst)
Phase 1: modules gesorteerd op (depth, naam)
  depth = langste pad naar base
  test modules laden NA hun dependencies
```

**COCREATORS equivalent:** Agent dependencies via `knowledgeIds` en `parentId`. Agent met parentId laadt NA parent agent.

## Key Files in odoo-reference/

| Pad | Wat | Jat wat |
|-----|-----|---------|
| `addons/sale/__manifest__.py` | Module manifest | Manifest format voor klant-configs |
| `addons/sale/models/` | Model definitie + inheritance | _inherit pattern voor agent templates |
| `addons/sale/security/ir.model.access.csv` | Access control CSV | Per-model CRUD rechten |
| `odoo/modules/migration.py` | Migratie manager | Pre/post/end migrate pattern |
| `odoo/modules/module_graph.py` | Dependency graph | Module load ordering |
| `odoo/modules/loading.py` | Module loader | Savepoint nesting per module |
| `odoo/tools/safe_eval.py` | Code sandbox | Bytecode whitelist |
| `odoo/service/db.py` | Backup/restore | ZIP dump met manifest |
| `odoo/orm/models.py:4099-4158` | Access check flow | ACL + rules + result chain |
| `odoo/addons/base/models/ir_rule.py` | Record-level security | Domain-based filtering |
| `odoo/addons/base/models/ir_module.py` | Module registry | State machine (6 states) |

## Wat we AL gebouwd hebben (op basis van Odoo patterns)

- `AgentCheckpoint` model — before/after state snapshots (= Odoo migration scripts)
- `SessionAuditEntry` model — volledige audit trail (= Odoo ir.logging)
- `ClientSandboxConfig` model — per-klant permissies (= Odoo ir.model.access)
- `checkpoint.ts` — rollback functie per entity type (= Odoo restore)
- `session-audit.ts` — audit logging (= Odoo ir.audit.log)
- `permission-policy.ts` — 5 permission modes (= Odoo access chain)
- `AccessGrant` model — resource-level rechten (= Odoo ir.rule)
- Document chunking (3000 chars max) voor Gemma4 sweet spot
