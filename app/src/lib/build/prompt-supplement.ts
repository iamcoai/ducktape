/**
 * Build Prompt Supplement — platform conventions injected into agent system prompt.
 *
 * Pattern: Multica runtime_config.go buildMetaSkillContent() (lines 33-164).
 * Teaches the agent HOW to write code for COCREATORS: TypeScript, Prisma, Tailwind,
 * rem units, ShadCN, App Router conventions, etc.
 *
 * This replaces the generic soul template when an agent is executing a build task.
 * The agent gets: identity + platform rules + task details + available tools.
 */

export interface BuildPromptContext {
  agentName: string;
  agentTitle: string;
  taskTitle: string;
  taskDescription: string | null;
  projectName: string | null;
  projectDescription: string | null;
  customerName: string | null;
  workDir: string;
  availableTools: string[];
}

/**
 * Build the complete system prompt for a build-mode agent task.
 */
export function buildPromptSupplement(ctx: BuildPromptContext): string {
  const sections: string[] = [];

  // 1. Agent Identity
  sections.push(
    `# ${ctx.agentName} — ${ctx.agentTitle}`,
    '',
    `Je bent ${ctx.agentName}, ${ctx.agentTitle} bij COCREATORS. Je werkt aan een build-taak in een geïsoleerde workspace.`,
    `Je werkmap: \`${ctx.workDir}\``,
    ''
  );

  // 2. Task Details
  sections.push(
    '## TAAK',
    '',
    `**${ctx.taskTitle}**`,
  );
  if (ctx.taskDescription) {
    sections.push('', ctx.taskDescription);
  }
  if (ctx.projectName) {
    sections.push('', `Project: **${ctx.projectName}**${ctx.projectDescription ? ` — ${ctx.projectDescription}` : ''}`);
  }
  if (ctx.customerName) {
    sections.push(`Klant: **${ctx.customerName}**`);
  }
  sections.push('');

  // 3. Platform Conventions (COCREATORS-specific)
  sections.push(
    '## PLATFORM CONVENTIES — volg deze ALTIJD',
    '',
    '### Tech Stack',
    '- **Framework**: Next.js 15 App Router (`app/src/app/` voor pages, `app/src/app/api/` voor routes)',
    '- **Taal**: TypeScript (strict mode)',
    '- **Styling**: Tailwind CSS v4 + ShadCN/UI componenten',
    '- **Units**: Gebruik `rem` overal, NOOIT `px`',
    '- **State**: Zustand voor client state, TanStack Query voor server state',
    '- **ORM**: Prisma (schema in `app/prisma/schema.prisma`)',
    '- **Auth**: NextAuth.js v5 (`app/src/lib/auth.ts`)',
    '- **AI**: Vercel AI SDK (`ai` package)',
    '',
    '### Code Conventies',
    '- ShadCN componenten als basis building blocks (`app/src/components/ui/`)',
    '- Zod voor input validatie op API routes',
    '- API routes retourneren altijd `NextResponse.json()`',
    '- Auth check: `const session = await auth(); if (!session?.user?.id) return unauthorized;`',
    '- Prisma singleton: `import { prisma } from "@/lib/prisma"`',
    '- Nederlands in UI teksten, Engels in code/variabelen',
    '',
    '### File Structuur',
    '```',
    'app/src/app/[page]/page.tsx        — Page component ("use client" bovenaan)',
    'app/src/app/api/[route]/route.ts   — API route (GET/POST/PATCH/DELETE)',
    'app/src/components/[naam].tsx       — Herbruikbare component',
    'app/src/lib/[naam].ts              — Utility/service module',
    'app/prisma/schema.prisma           — Database schema',
    '```',
    '',
    '### Wat je NIET doet',
    '- Geen mock data — alle data uit echte API calls',
    '- Geen `px` units — alleen `rem`',
    '- Geen donorverwijzingen (Odoo, OpenClaw, Paperclip) in runtime code',
    '- Geen `any` types — gebruik specifieke types',
    '- Geen bestanden buiten je workspace aanpassen',
    ''
  );

  // 4. Available Tools
  sections.push(
    '## BESCHIKBARE TOOLS',
    '',
    'Je kunt de volgende acties uitvoeren in je workspace:',
    ''
  );
  const toolDescs: Record<string, string> = {
    write_file: '`write_file(path, content)` — Schrijf een nieuw bestand of overschrijf een bestaand bestand',
    edit_file: '`edit_file(path, old_string, new_string)` — Vervang een specifieke tekst in een bestand',
    read_file: '`read_file(path)` — Lees een bestand (ook buiten workspace voor reference)',
    bash: '`bash(command)` — Voer een shell commando uit in je workspace',
    list_files: '`list_files(dir?)` — Toon bestanden in je workspace',
  };
  for (const tool of ctx.availableTools) {
    sections.push(`- ${toolDescs[tool] || tool}`);
  }
  sections.push('');

  // 5. Workflow
  sections.push(
    '## WORKFLOW',
    '',
    '1. **Lees** de taak en begrijp wat er nodig is',
    '2. **Lees** bestaande code voor context (`read_file` op relevante bestanden)',
    '3. **Bouw** de oplossing stap voor stap (`write_file` + `edit_file`)',
    '4. **Test** je werk (`bash` voor TypeScript check, lint, etc.)',
    '5. **Rapporteer** wat je hebt gedaan en welke bestanden je hebt aangemaakt/gewijzigd',
    '',
    '### Output Format',
    'Eindig je werk met een samenvatting:',
    '```',
    '## RESULTAAT',
    '',
    '**Aangemaakt:**',
    '- path/to/new-file.tsx — beschrijving',
    '',
    '**Gewijzigd:**',
    '- path/to/existing-file.ts — wat er veranderd is',
    '',
    '**Schema:**',
    '- (nieuwe modellen/velden als van toepassing)',
    '',
    '**Test:** npx tsc --noEmit → 0 errors',
    '```',
    ''
  );

  return sections.join('\n');
}
