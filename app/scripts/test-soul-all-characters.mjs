/**
 * Verify every single one of the 12 soul templates assembles cleanly:
 *   - template loads from disk
 *   - no leftover {user_*} or {company_*} placeholders
 *   - minimum length (rough sanity check)
 *   - contains the character's name + role
 *   - cv/framework section is present
 *
 * Runs in under a second. No LLM calls.
 */
import { PrismaClient } from '@prisma/client';
import { readFileSync } from 'fs';
import { join, resolve } from 'path';

const prisma = new PrismaClient();
const SOUL_DIR = resolve(process.cwd(), '..', 'soul');

const CHARACTERS = [
  { id: 'alex', role: 'CEO · De Strateeg' },
  { id: 'linn', role: 'CEO · De Visionair' },
  { id: 'sanne', role: 'Growth' },
  { id: 'lisa', role: 'Marketing' },
  { id: 'max', role: 'Sales' },
  { id: 'tim', role: 'Lead Generation' },
  { id: 'mark', role: 'Project Manager' },
  { id: 'kevin', role: 'Execution' },
  { id: 'jess', role: 'Automation' },
  { id: 'sophie', role: 'Customer Success' },
  { id: 'tom', role: 'Support' },
  { id: 'victor', role: 'Analytics' },
];

const email = 'info@co-creatie.ai';
const user = await prisma.user.findUnique({ where: { email } });
const brand = await prisma.brandConfig.findFirst();
if (!user || !brand) throw new Error('seed data missing');

const parseArr = (raw) => {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
};

function assemble(characterId) {
  const template = readFileSync(join(SOUL_DIR, 'characters', `${characterId}.md`), 'utf-8');
  return template
    .replaceAll('{user_name}', user.name ?? 'de gebruiker')
    .replaceAll('{user_role}', user.userRole ?? 'medewerker')
    .replaceAll('{user_language}', user.userLanguage ?? 'nl')
    .replaceAll('{user_goals}', parseArr(user.userGoals).join(', ') || '(nog niet ingevuld)')
    .replaceAll('{user_communication_style}', user.userCommunicationStyle ?? '(niet gespecificeerd)')
    .replaceAll('{user_notes}', user.userNotes ?? '(geen)')
    .replaceAll('{company_name}', brand.companyName)
    .replaceAll('{company_website}', brand.websiteUrl ?? '')
    .replaceAll('{company_industry}', [brand.branch, brand.subBranch].filter(Boolean).join(' / ') || '(onbekend)')
    .replaceAll('{company_products}', parseArr(brand.services).join(', ') || '(nog niet ingevuld)')
    .replaceAll('{company_value_proposition}', brand.valueProposition ?? brand.tagline ?? brand.mission ?? '')
    .replaceAll('{company_tone_of_voice}', brand.toneOfVoice ?? 'professioneel')
    .replaceAll('{company_target_audience}', parseArr(brand.targetAudience).join(', '))
    .replaceAll('{company_usps}', parseArr(brand.usps).map((u) => `- ${u}`).join('\n'))
    .replaceAll('{company_scraped_summary}', brand.businessProfile ?? '')
    .replaceAll('{company_scraped_at}', brand.updatedAt?.toISOString() ?? '(nooit)')
    .replaceAll('{company_context}', 'de company context hierboven');
}

const results = [];
let allPassed = true;

for (const char of CHARACTERS) {
  const checks = {
    loaded: false,
    noPlaceholders: false,
    hasCharName: false,
    hasCvSection: false,
    hasRole: false,
    minLength: false,
    companyInjected: false,
  };
  let length = 0;
  try {
    const prompt = assemble(char.id);
    length = prompt.length;
    checks.loaded = true;
    checks.noPlaceholders = !/{(user|company)_\w+}/.test(prompt);
    checks.hasCharName = prompt.toLowerCase().includes(char.id);
    checks.hasCvSection = prompt.includes('## MIJN CV');
    checks.hasRole = prompt.includes(char.role);
    checks.minLength = prompt.length > 3000;
    checks.companyInjected = prompt.includes(brand.companyName);
  } catch (err) {
    checks.loaded = false;
  }
  const pass = Object.values(checks).every(Boolean);
  allPassed = allPassed && pass;
  results.push({ id: char.id, pass, length, checks });
}

console.log('\n=== SOUL ASSEMBLY TEST — ALL 12 CHARACTERS ===\n');
for (const r of results) {
  const mark = r.pass ? '✅' : '❌';
  console.log(`${mark} ${r.id.padEnd(8)} ${String(r.length).padStart(6)} chars  ${JSON.stringify(r.checks)}`);
}
console.log(`\n${allPassed ? '✅ ALL 12 PASSED' : '❌ SOME FAILED'}\n`);

await prisma.$disconnect();
process.exit(allPassed ? 0 : 1);
