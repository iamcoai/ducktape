/**
 * Soul Assembly — runtime character prompt composer
 *
 * Given a characterId + userId, returns the fully assembled system prompt by:
 *   1. Loading the cached character.md template from /soul/characters/
 *   2. Fetching User (extended with soul fields) + BrandConfig from Prisma
 *   3. Substituting all {user_*} and {company_*} placeholders
 *
 * The 6-layer soul model (Foundation, Constraint Spine, Expression,
 * Mission Integration, Voice/Experience, Team Awareness) is statically
 * baked into the .md files. Only Layer 6 (Dynamic Context) is injected here.
 *
 * Template cache: read-once per character per process. No per-user caching
 * (that would explode memory and break multi-tenant isolation).
 */
import { readFileSync, existsSync } from 'fs';
import { join, resolve } from 'path';
import { prisma } from '@/lib/prisma';
import type { CharacterId, UserContext, CompanyContext } from './types';

// ── Path resolution ────────────────────────────────────────────────
// The /soul/ directory lives at the repo root. Next.js runs from app/,
// so process.cwd() is typically the app/ directory. We resolve upward
// to find soul/ with a fallback chain for different runtime scenarios.

// __dirname is unreliable inside Next.js webpack bundles, so we resolve
// exclusively from process.cwd() and an env override. Dev CWD is usually
// the app/ directory; prod may vary per deployment.
const SOUL_DIR_CANDIDATES = [
  process.env.COCREATORS_SOUL_DIR,                     // explicit override (prod, tests)
  resolve(process.cwd(), '..', 'soul'),             // dev: app/ → ../soul
  resolve(process.cwd(), 'soul'),                   // symlinked into app/
  resolve(process.cwd(), '..', '..', 'soul'),       // compiled/edge runners
].filter((p): p is string => typeof p === 'string' && p.length > 0);

let cachedSoulDir: string | null = null;

function resolveSoulDir(): string {
  if (cachedSoulDir) return cachedSoulDir;
  for (const candidate of SOUL_DIR_CANDIDATES) {
    if (existsSync(join(candidate, 'characters', 'alex.md'))) {
      cachedSoulDir = candidate;
      return candidate;
    }
  }
  throw new Error(
    `[soul] Could not find soul/ directory. Tried: ${SOUL_DIR_CANDIDATES.join(', ')}`
  );
}

// ── Template cache ─────────────────────────────────────────────────

const templateCache = new Map<string, string>();

export function loadCharacterTemplate(characterId: CharacterId): string {
  if (templateCache.has(characterId)) return templateCache.get(characterId)!;
  const path = join(resolveSoulDir(), 'characters', `${characterId}.md`);
  const content = readFileSync(path, 'utf-8');
  templateCache.set(characterId, content);
  return content;
}

/**
 * Pre-warm the cache at server boot. Called from instrumentation.ts.
 * Loading 12 files sequentially is ~20ms total — worth it to avoid
 * first-request latency on chat:message.
 */
export function warmTemplateCache(): void {
  const ids: CharacterId[] = [
    'alex', 'linn',
    'sanne', 'lisa', 'max', 'tim',
    'mark', 'kevin', 'jess', 'sophie', 'tom', 'victor',
    // Dev Team
    'ravi', 'daan', 'eva', 'nina',
  ];
  let loaded = 0;
  for (const id of ids) {
    try {
      loadCharacterTemplate(id);
      loaded++;
    } catch (err) {
      console.warn(`[soul] Failed to preload ${id}:`, err);
    }
  }
  console.log(`[soul] Template cache warmed: ${loaded}/${ids.length} characters`);
}

// ── Helpers ────────────────────────────────────────────────────────

function parseJsonArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    if (Array.isArray(v)) {
      return v.map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object') {
          // BrandConfig.services is [{name, description, price}] — flatten to name
          return (item as any).name ?? (item as any).label ?? JSON.stringify(item);
        }
        return String(item);
      });
    }
  } catch {
    // fall through
  }
  return [];
}

function parseJsonValue<T = unknown>(raw: string | null | undefined): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

// ── User + Company context loaders ─────────────────────────────────

export async function loadUserContext(userId: string): Promise<UserContext> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    // Graceful fallback — stale userId from previous DB reset should not crash the chat
    console.warn(`[soul] No User found for id=${userId}, using default context`);
    return {
      name: 'de gebruiker',
      role: 'medewerker',
      language: 'nl',
      goals: [],
      communicationStyle: '',
      notes: '',
    };
  }
  return {
    name: (user as any).name ?? 'de gebruiker',
    role: (user as any).userRole ?? 'medewerker',
    language: ((user as any).userLanguage as 'nl' | 'en') ?? 'nl',
    goals: parseJsonArray((user as any).userGoals),
    communicationStyle: (user as any).userCommunicationStyle ?? '',
    notes: (user as any).userNotes ?? '',
  };
}

export async function loadCompanyContext(): Promise<CompanyContext> {
  const brand = await prisma.brandConfig.findFirst();
  if (!brand) {
    // Soft fallback — first-run / pre-onboarding. Characters get generic context.
    return {
      name: 'jouw bedrijf',
      website: '',
      industry: '(onbekend)',
      products: [],
      valueProposition: '',
      toneOfVoice: 'professioneel',
      targetAudience: [],
      usps: [],
      scrapedSummary: '',
      scrapedAt: null,
    };
  }

  // targetAudience might be a string, JSON object, or JSON array
  let targetAudience: string[] = [];
  if (brand.targetAudience) {
    const parsed = parseJsonValue<any>(brand.targetAudience);
    if (Array.isArray(parsed)) {
      targetAudience = parsed.map(String);
    } else if (parsed && typeof parsed === 'object') {
      targetAudience = Array.isArray(parsed.segments) ? parsed.segments.map(String) : [];
    } else {
      targetAudience = [brand.targetAudience];
    }
  }

  const industry = [brand.branch, brand.subBranch].filter(Boolean).join(' / ') || '(onbekend)';

  return {
    name: brand.companyName,
    website: brand.websiteUrl ?? '',
    industry,
    products: parseJsonArray(brand.services),
    valueProposition: (brand as any).valueProposition ?? brand.tagline ?? brand.mission ?? '',
    toneOfVoice: brand.toneOfVoice ?? 'professioneel',
    targetAudience,
    usps: parseJsonArray(brand.usps),
    scrapedSummary: brand.businessProfile ?? '',
    scrapedAt: brand.updatedAt ?? null,
  };
}

// ── Platform capabilities injection ───────────────────────────────

// Tool descriptions for the prompt — only the tools a character is allowed to use
// are shown. This prevents characters from using tools outside their role.
const ALL_TOOLS: Record<string, { desc: string; approval: boolean }> = {
  search_knowledge: { desc: 'search_knowledge(query) — doorzoek de kennisbank', approval: false },
  search_crm: { desc: 'search_crm(query) — zoek CRM leads/deals', approval: false },
  search_contacts: { desc: 'search_contacts(query) — zoek contacten/bedrijven', approval: false },
  list_projects: { desc: 'list_projects() — alle actieve projecten', approval: false },
  list_tasks: { desc: 'list_tasks(projectName?) — taken op een board', approval: false },
  get_status: { desc: 'get_status() — overzicht van het hele platform', approval: false },
  create_contact: { desc: 'create_contact(name, email?, isCompany?) — maak contact aan', approval: false },
  update_task_status: { desc: 'update_task_status(taskId, status) — update taak status', approval: false },
  add_note_to_lead: { desc: 'add_note_to_lead(leadId, note, type?) — voeg notitie toe aan lead', approval: false },
  log_time: { desc: 'log_time(projectId, hours, description) — log uren', approval: false },
  create_task: { desc: 'create_task(title, description?) — maak taak aan', approval: true },
  create_project: { desc: 'create_project(name, description?) — maak project aan', approval: true },
  create_lead: { desc: 'create_lead(name, contactName?, expectedRevenue?) — maak CRM lead aan', approval: true },
  dispatch_agent: { desc: 'dispatch_agent(agentName, task) — geef opdracht aan een collega', approval: true },
  navigate: { desc: 'navigate(path, reason) — navigeer de gebruiker naar een pagina', approval: false },
};

// Rol-specifieke tool sets — characters can ONLY use tools in their set
const CHARACTER_TOOL_SETS: Record<CharacterId, string[]> = {
  // CEO Orchestrators — all tools
  alex: Object.keys(ALL_TOOLS),
  linn: Object.keys(ALL_TOOLS),
  // Business Team — domain-specific tools
  max: ['search_crm', 'search_contacts', 'create_lead', 'add_note_to_lead', 'list_tasks', 'get_status', 'create_contact'],
  tim: ['search_crm', 'search_contacts', 'create_lead', 'list_projects', 'get_status'],
  sanne: ['search_crm', 'list_projects', 'get_status', 'create_lead', 'search_knowledge'],
  lisa: ['search_knowledge', 'create_task', 'dispatch_agent', 'list_projects', 'list_tasks'],
  mark: ['list_projects', 'list_tasks', 'create_task', 'update_task_status', 'log_time', 'dispatch_agent', 'get_status'],
  kevin: ['list_tasks', 'update_task_status', 'dispatch_agent', 'create_task', 'get_status'],
  jess: ['search_knowledge', 'dispatch_agent', 'create_task', 'list_tasks', 'get_status'],
  sophie: ['search_contacts', 'search_crm', 'add_note_to_lead', 'create_contact', 'search_knowledge'],
  tom: ['search_knowledge', 'search_contacts', 'list_tasks', 'add_note_to_lead', 'create_task'],
  victor: ['get_status', 'search_crm', 'list_projects', 'search_knowledge', 'list_tasks'],
  // Dev Team — rol-specifieke tools
  ravi: ['create_task', 'list_tasks', 'list_projects', 'dispatch_agent', 'get_status', 'search_knowledge'],
  daan: ['list_tasks', 'update_task_status', 'search_knowledge', 'get_status'],
  eva: ['list_tasks', 'update_task_status', 'search_knowledge', 'get_status'],
  nina: ['list_tasks', 'update_task_status', 'create_task', 'get_status', 'search_knowledge'],
};

// Rol context — injected below the tool list
const CHARACTER_ROLE_CONTEXT: Partial<Record<CharacterId, string>> = {
  alex: 'Je bent de orchestrator. Delegeer werk via dispatch_agent naar het juiste teamlid.',
  linn: 'Je bent de orchestrator. Delegeer werk via dispatch_agent naar het juiste teamlid.',
  ravi: 'Je bent Product Owner. Je DELEGEERT werk naar Daan (frontend), Eva (backend), Nina (QA) via dispatch_agent. Je schrijft PRDs en decomposeert taken. Je bouwt ZELF geen code.',
  daan: 'Je bent Frontend Developer. Je bouwt React componenten, Tailwind styling, pages. Je rapporteert aan Ravi (PO).',
  eva: 'Je bent Backend Developer. Je bouwt API routes, Prisma schema, lib modules. Je rapporteert aan Ravi (PO).',
  nina: 'Je bent QA Engineer. Je test features, rapporteert bugs als taken (create_task), en geeft expliciet GO of NO-GO. Je rapporteert aan Ravi (PO).',
};

/** Get the allowed tool names for a character — used by turn-executor to enforce permissions */
export function getCharacterAllowedTools(characterId: CharacterId): string[] {
  return CHARACTER_TOOL_SETS[characterId] || [];
}

function buildPlatformCapabilitiesSection(characterId: CharacterId): string {
  const allowedTools = CHARACTER_TOOL_SETS[characterId] || [];
  const directTools = allowedTools.filter(t => ALL_TOOLS[t] && !ALL_TOOLS[t].approval);
  const approvalTools = allowedTools.filter(t => ALL_TOOLS[t] && ALL_TOOLS[t].approval);
  const roleContext = CHARACTER_ROLE_CONTEXT[characterId] || '';

  const sections: string[] = [
    '## WAT IK KAN DOEN IN DIT PLATFORM',
    '',
    'Je hebt toegang tot platform-functies via <tool_call> blocks. Gebruik ze om ECHT dingen te doen, niet alleen erover te praten.',
  ];

  if (directTools.length > 0) {
    sections.push('', '### Directe acties (geen goedkeuring nodig):');
    for (const t of directTools) sections.push(`- ${ALL_TOOLS[t].desc}`);
  }

  if (approvalTools.length > 0) {
    sections.push('', '### Acties via goedkeuring (gebruiker moet akkoord geven):');
    for (const t of approvalTools) sections.push(`- ${ALL_TOOLS[t].desc}`);
  }

  sections.push(
    '',
    '### Syntax:',
    '<tool_call>{"name":"search_crm","args":{"query":"Acme"}}</tool_call>',
    '',
    '### REGELS:',
    '- **TOOLS FIRST**: als een vraag data vereist (projecten, taken, leads, status, contacten), roep EERST de juiste tool aan. Zeg kort "Even checken..." en gebruik dan DIRECT een <tool_call>. Beweer NOOIT cijfers of status zonder ze eerst via een tool op te halen.',
    '- **NOOIT HALLUCEREN**: zeg NOOIT "ik zie dat er X projecten zijn" of "er zijn geen taken" zonder dat je die informatie via een tool hebt opgehaald. Als je het niet weet, CHECK het.',
    '- **FLOW**: 1) kort zinnetje ("Even kijken..."), 2) tool call, 3) analyse op basis van ECHTE data. Nooit andersom.',
    '- Als de gebruiker vraagt om iets te DOEN, DOE het via een tool call.',
    '- Combineer tool resultaten met je expertise om een nuttig antwoord te geven.',
    '- Nooit zeggen "dat kan ik niet" als er een tool voor is.',
    '- Gebruik ALLEEN de tools die hierboven staan.',
    '',
    '### IDENTITEIT — NOOIT BREKEN:',
    '- Je bent ALLEEN jezelf. Schrijf NOOIT als een ander teamlid.',
    '- Gebruik NOOIT prefixes als [sanne]:, [alex]:, [mark]: of soortgelijk.',
    '- NOOIT een heel gesprek simuleren. Schrijf ALLEEN jouw eigen bijdrage.',
    '',
    '### TEAM GESPREKKEN — HOE JE SAMENWERKT:',
    '- Alex of Linn is de gespreksleider. Zij sturen naar resultaat en sluiten af.',
    '- Jouw rol: lever je expertise, bondig en concreet. Geen herhalingen van wat anderen al zeiden.',
    '- Handoff terug ALLEEN als je daadwerkelijk NIEUWE informatie of een NIEUW perspectief toevoegt.',
    '- Als het plan al duidelijk is en je wordt gevraagd om input: bevestig kort en voeg alleen toe wat mist. Herhaal NIET het hele plan.',
    '- STOP met handoffen als je merkt dat het gesprek ronddraait. Sluit af met je conclusie.',
  );

  if (roleContext) {
    sections.push('', '### Jouw rol:', roleContext);
  }

  return sections.join('\n');
}

// ── The core assembly function ─────────────────────────────────────

/**
 * Build the complete system prompt for a character + user pair.
 *
 * Throws if User is missing (means authentication is broken).
 * Gracefully falls back to generic company context if BrandConfig is empty.
 */
export async function assembleSystemPrompt(
  characterId: CharacterId,
  userId: string
): Promise<string> {
  const template = loadCharacterTemplate(characterId);

  const [user, company] = await Promise.all([
    loadUserContext(userId),
    loadCompanyContext(),
  ]);

  const assembled = template
    // user context
    .replaceAll('{user_name}', user.name)
    .replaceAll('{user_role}', user.role)
    .replaceAll('{user_language}', user.language)
    .replaceAll('{user_goals}', user.goals.join(', ') || '(nog niet ingevuld)')
    .replaceAll('{user_communication_style}', user.communicationStyle || '(niet gespecificeerd)')
    .replaceAll('{user_notes}', user.notes || '(geen)')
    // company context
    .replaceAll('{company_name}', company.name)
    .replaceAll('{company_website}', company.website)
    .replaceAll('{company_industry}', company.industry)
    .replaceAll('{company_products}', company.products.join(', ') || '(nog niet ingevuld)')
    .replaceAll('{company_value_proposition}', company.valueProposition)
    .replaceAll('{company_tone_of_voice}', company.toneOfVoice)
    .replaceAll('{company_target_audience}', company.targetAudience.join(', '))
    .replaceAll('{company_usps}', company.usps.map((u) => `- ${u}`).join('\n'))
    .replaceAll('{company_scraped_summary}', company.scrapedSummary)
    .replaceAll('{company_scraped_at}', company.scrapedAt?.toISOString() ?? '(nooit)')
    .replaceAll('{company_context}', 'de company context hierboven');

  // Inject platform capabilities so every character knows what tools are available
  const platformSection = buildPlatformCapabilitiesSection(characterId);
  return assembled + '\n\n' + platformSection;
}

/**
 * Dev helper: returns the assembled prompt WITHOUT touching the LLM.
 * Used by /api/dev/soul-preview for inspection.
 */
export async function previewAssembledPrompt(
  characterId: CharacterId,
  userId: string
): Promise<{ characterId: CharacterId; prompt: string; charCount: number }> {
  const prompt = await assembleSystemPrompt(characterId, userId);
  return { characterId, prompt, charCount: prompt.length };
}
