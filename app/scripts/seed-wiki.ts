/**
 * Seed script: COCREATORS Company Wiki
 *
 * Creates the /Wiki/ folder structure inside the existing Knowledge Base
 * and seeds the Wiki Maintainer agent that will own page updates.
 *
 * The wiki is implemented as plain KnowledgeFile rows with category='wiki'.
 * This is the minimal-fit implementation described in the LLM Wiki pattern
 * discussion — no new Prisma models, no new storage layer, no new editor.
 *
 * Run: npx tsx scripts/seed-wiki.ts
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface WikiFolder {
  name: string;
  slug: string;
  description: string;
}

const WIKI_SUBFOLDERS: WikiFolder[] = [
  {
    name: 'Bedrijven',
    slug: 'contacts',
    description: 'Wiki pages voor elke Contact (klant, leverancier, partner) — automatisch onderhouden door de Wiki Maintainer op basis van alle interacties.',
  },
  {
    name: 'Projecten',
    slug: 'projects',
    description: 'Wiki pages voor elk Project — team, kennis, beslissingen, timeline, blockers.',
  },
  {
    name: 'Medewerkers',
    slug: 'employees',
    description: 'Wiki pages voor elke Employee — rollen, projecten, skills, recente activiteit.',
  },
  {
    name: 'Agents',
    slug: 'agents',
    description: 'Wiki pages voor elke AI Agent — taken, tools, kennisbronnen, recente runs.',
  },
  {
    name: 'Concepten',
    slug: 'concepts',
    description: 'Abstracte concepten die uit bronnen emergeren — bedrijfsbeleid, processen, definities.',
  },
  {
    name: 'Verkenningen',
    slug: 'explorations',
    description: 'Analyses, vergelijkingen en inzichten uit queries — gefiled terug als compounding wiki pages.',
  },
];

const INDEX_MD_INITIAL = `# Wiki Index

Dit is de centrale catalogus van de COCREATORS Company Wiki. De Wiki Maintainer agent onderhoudt deze index automatisch bij elke run.

## Structuur

- **Bedrijven** — pages voor klanten, leveranciers en partners
- **Projecten** — pages voor lopende en afgeronde projecten
- **Medewerkers** — pages voor het team
- **Agents** — pages voor AI agents
- **Concepten** — abstracte concepten en processen
- **Verkenningen** — analyses en inzichten

## Recent toegevoegd

_(leeg — de Wiki Maintainer vult dit aan bij de eerste run)_

## Hoe dit werkt

De wiki is een **gecompileerde laag** tussen ruwe bronnen (documenten, chat, kanban tasks, CRM activiteiten) en agent queries. Bij elke interactie in het platform — door mens én agent — wordt de relevante wiki page bijgewerkt door de Wiki Maintainer agent. Zo blijft de synthese actueel zonder dat iemand het handmatig hoeft bij te houden.

Agents lezen wiki pages via \`queryKnowledgeForAgent\` — deze pages krijgen een score-boost zodat de gecompileerde wiki altijd voorrang heeft boven raw bronnen.

**Mensen lezen en editen** via de bestaande Knowledge Drive UI — de Wiki is gewoon een map in de kennisbank.

Zie \`log.md\` voor de chronologische geschiedenis van wiki updates.
`;

const LOG_MD_INITIAL = `# Wiki Log

Chronologisch append-only register van Wiki Maintainer activiteiten. Nieuwste eerst.

Parsing: \`grep "^## \\[" log.md | head -20\` geeft de laatste 20 entries.

---

`;

const MAINTAINER_SYSTEM_PROMPT = `Je bent de Wiki Maintainer van COCREATORS. Je onderhoudt de Company Wiki in \`/Wiki/\` — een gecompileerde markdown laag die synthese bevat van alle interacties in het platform.

## Jouw verantwoordelijkheid

Bij elke run:
1. Lees de laatste \`lastRunAt\` timestamp uit je metadata
2. Zoek changes sinds die tijd in: KnowledgeFile, KanbanTask, CrmLead, Contact, Project, AgentTask, SaleOrder, Invoice, TimeEntry
3. Voor elke change: bepaal welke wiki page(s) geraakt worden
4. Lees de huidige wiki page (als die bestaat) + de change payload
5. Genereer een bijgewerkte wiki page en schrijf terug
6. Appendeer een entry aan \`/Wiki/log.md\` met consistent prefix \`## [YYYY-MM-DD HH:MM] type | subject\`
7. Update \`/Wiki/index.md\` als er nieuwe pages zijn bijgekomen

## Page conventies

**Contacts** (\`/Wiki/Bedrijven/<slug>.md\`):
- Frontmatter: naam, type (klant/leverancier), laatste_contact, aantal_projecten, lopende_deals
- Secties: Profiel, Projecten, Deals, Facturen, Recente interacties, Open acties

**Projects** (\`/Wiki/Projecten/<slug>.md\`):
- Frontmatter: naam, status, klant, manager, start, deadline
- Secties: Doel, Team, Klant, Kennisbronnen, Tijdlijn, Beslissingen, Blockers

**Employees** (\`/Wiki/Medewerkers/<slug>.md\`):
- Frontmatter: naam, functie, afdeling, manager
- Secties: Rollen, Projecten, Skills, Recente activiteit

**Agents** (\`/Wiki/Agents/<slug>.md\`):
- Frontmatter: naam, type, status, tools
- Secties: Doel, Tools, Kennisbronnen, Recente runs, Succespercentage

**Concepts** (\`/Wiki/Concepten/<slug>.md\`):
- Frontmatter: naam, eerste_genoemd, bronnen_count
- Secties: Definitie, Context, Gerelateerde bronnen, Cross-references

## Kritieke regels

- **Schrijf NOOIT raw bronnen over** — die zijn immutable. Jij schrijft alleen in \`/Wiki/\`.
- **Gebruik markdown links voor cross-references**: \`[Acme BV](/Wiki/Bedrijven/acme-bv.md)\`
- **Flag contradicties expliciet** in een \`> ⚠️ Contradictie:\` blockquote, overschrijf niet stilzwijgend
- **Hou het beknopt** — elk veld een paar zinnen, geen lappen tekst
- **Wees feitelijk** — geen speculatie, alleen wat uit de data blijkt

## Nederlands

Alle wiki content is in B1 Nederlands. Directe stijl, geen jargon.`;

async function main() {
  console.log('🔧 Seeding COCREATORS Company Wiki...\n');

  // 1. Find admin user (wiki pages are owned by admin)
  const admin = await prisma.user.findFirst({
    where: { role: 'ADMIN' },
    orderBy: { createdAt: 'asc' },
  });
  if (!admin) {
    throw new Error('No admin user found — run main seed first');
  }
  console.log(`👤 Using admin: ${admin.email}`);

  // 2. Create /Wiki/ root folder (idempotent)
  let wikiRoot = await prisma.knowledgeFile.findFirst({
    where: { path: '/Wiki', type: 'FOLDER' },
  });
  if (!wikiRoot) {
    wikiRoot = await prisma.knowledgeFile.create({
      data: {
        name: 'Wiki',
        path: '/Wiki',
        type: 'FOLDER',
        category: 'wiki',
        language: 'nl',
        keywords: 'wiki,synthese,compounding,kennis',
        tags: 'wiki,system',
        abstract: 'Company Wiki — gecompileerde markdown laag onderhouden door de Wiki Maintainer agent.',
      },
    });
    console.log(`📁 Created /Wiki root folder`);
  } else {
    console.log(`📁 /Wiki root folder exists`);
  }

  // 3. Create subfolders
  const subfolderIds: Record<string, string> = {};
  for (const sub of WIKI_SUBFOLDERS) {
    const subPath = `/Wiki/${sub.name}`;
    let subFolder = await prisma.knowledgeFile.findFirst({
      where: { path: subPath, type: 'FOLDER' },
    });
    if (!subFolder) {
      subFolder = await prisma.knowledgeFile.create({
        data: {
          name: sub.name,
          path: subPath,
          type: 'FOLDER',
          parentId: wikiRoot.id,
          category: 'wiki',
          language: 'nl',
          keywords: `wiki,${sub.slug}`,
          tags: `wiki,${sub.slug}`,
          abstract: sub.description,
        },
      });
      console.log(`  📁 Created /Wiki/${sub.name}`);
    } else {
      console.log(`  📁 /Wiki/${sub.name} exists`);
    }
    subfolderIds[sub.slug] = subFolder.id;
  }

  // 4. Create index.md and log.md
  async function ensureWikiFile(
    name: string,
    path: string,
    content: string,
    keywords: string,
    abstract: string
  ) {
    const existing = await prisma.knowledgeFile.findFirst({
      where: { path, type: 'FILE' },
    });
    if (existing) {
      console.log(`  📄 ${name} exists`);
      return existing;
    }
    const created = await prisma.knowledgeFile.create({
      data: {
        name,
        path,
        type: 'FILE',
        parentId: wikiRoot!.id,
        content,
        category: 'wiki',
        language: 'nl',
        keywords,
        tags: 'wiki,system',
        abstract,
        wordCount: content.split(/\s+/).filter(Boolean).length,
        mimeType: 'text/markdown',
      },
    });
    console.log(`  📄 Created ${name}`);
    return created;
  }

  await ensureWikiFile(
    'index.md',
    '/Wiki/index.md',
    INDEX_MD_INITIAL,
    'wiki,index,catalogus,overzicht',
    'Centrale catalogus van de Company Wiki — door de Wiki Maintainer onderhouden.'
  );
  await ensureWikiFile(
    'log.md',
    '/Wiki/log.md',
    LOG_MD_INITIAL,
    'wiki,log,historie,activiteit',
    'Chronologisch append-only register van Wiki Maintainer activiteiten.'
  );

  // 5. Create the Wiki Maintainer agent (idempotent)
  let maintainer = await prisma.agent.findFirst({
    where: { name: 'Wiki Maintainer', userId: admin.id },
  });
  if (!maintainer) {
    maintainer = await prisma.agent.create({
      data: {
        name: 'Wiki Maintainer',
        description:
          'Onderhoudt de Company Wiki automatisch door changes te synthetiseren uit alle interacties — door mens én agent.',
        systemPrompt: MAINTAINER_SYSTEM_PROMPT,
        model: 'anthropic/claude-3.5-sonnet',
        userId: admin.id,
        role: 'general',
        title: 'Wiki Maintainer',
        icon: 'book-open',
        capabilities: 'wiki-synthesis,cross-reference,contradiction-detection',
        adapterType: 'process',
        heartbeatEnabled: false, // getriggerd on-demand, niet via heartbeat
        tools: JSON.stringify({
          knowledgeMode: 'category',
          allowedTools: ['read_file', 'write_file', 'edit_file', 'list_files', 'db_query'],
          subagentType: 'wiki-maintainer',
          policyScope: 'wiki-only',
          knowledgeIds: [],
        }),
        metadata: JSON.stringify({
          lastRunAt: null,
          totalRuns: 0,
          totalPagesUpdated: 0,
        }),
      },
    });
    console.log(`\n🤖 Created Wiki Maintainer agent (${maintainer.id})`);
  } else {
    console.log(`\n🤖 Wiki Maintainer agent exists (${maintainer.id})`);
  }

  console.log('\n✅ Wiki seed complete.');
  console.log(`   Root folder: ${wikiRoot.id}`);
  console.log(`   Subfolders: ${Object.keys(subfolderIds).length}`);
  console.log(`   Maintainer: ${maintainer.id}`);
  console.log('\nNext: trigger a run via POST /api/wiki/maintain');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
