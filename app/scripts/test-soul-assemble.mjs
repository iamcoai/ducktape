/**
 * Quick verification that the soul assembly pipeline works end-to-end.
 * Loads max.md, injects user + company context, and prints the first
 * 800 chars of the assembled prompt so we can eyeball placeholder
 * substitution without starting the full chat.
 */
import { PrismaClient } from '@prisma/client';
import { readFileSync } from 'fs';
import { join, resolve } from 'path';

const prisma = new PrismaClient();
const SOUL_DIR = resolve(process.cwd(), '..', 'soul');

const email = 'info@co-creatie.ai';
const user = await prisma.user.findUnique({ where: { email } });
if (!user) throw new Error(`No user: ${email}`);

const brand = await prisma.brandConfig.findFirst();
if (!brand) throw new Error('No BrandConfig');

const template = readFileSync(join(SOUL_DIR, 'characters', 'max.md'), 'utf-8');

const parseArr = (raw) => {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    if (Array.isArray(v)) return v.map(String);
  } catch {}
  return [];
};

const prompt = template
  .replaceAll('{user_name}', user.name ?? 'de gebruiker')
  .replaceAll('{user_role}', user.userRole ?? 'medewerker')
  .replaceAll('{user_language}', user.userLanguage ?? 'nl')
  .replaceAll('{user_goals}', parseArr(user.userGoals).join(', ') || '(nog niet ingevuld)')
  .replaceAll('{user_communication_style}', user.userCommunicationStyle ?? '(niet gespecificeerd)')
  .replaceAll('{user_notes}', user.userNotes ?? '(geen)')
  .replaceAll('{company_name}', brand.companyName)
  .replaceAll('{company_website}', brand.websiteUrl ?? '')
  .replaceAll('{company_industry}', [brand.branch, brand.subBranch].filter(Boolean).join(' / ') || '(onbekend)')
  .replaceAll('{company_products}', parseArr(brand.services).map(s => {
    try { const j = JSON.parse(s); return j.name ?? s; } catch { return s; }
  }).join(', ') || '(nog niet ingevuld)')
  .replaceAll('{company_value_proposition}', brand.valueProposition ?? brand.tagline ?? brand.mission ?? '')
  .replaceAll('{company_tone_of_voice}', brand.toneOfVoice ?? 'professioneel')
  .replaceAll('{company_target_audience}', parseArr(brand.targetAudience).join(', '))
  .replaceAll('{company_usps}', parseArr(brand.usps).map(u => `- ${u}`).join('\n'))
  .replaceAll('{company_scraped_summary}', brand.businessProfile ?? '')
  .replaceAll('{company_scraped_at}', brand.updatedAt?.toISOString() ?? '(nooit)')
  .replaceAll('{company_context}', 'de company context hierboven');

console.log('=== ASSEMBLED PROMPT FOR MAX ===');
console.log(prompt.slice(0, 1200));
console.log('\n... (truncated) ...\n');
console.log(`Total length: ${prompt.length} chars`);

// Check for leftover placeholders
const leftover = prompt.match(/\{(user|company)_\w+\}/g);
if (leftover) {
  console.log(`⚠️  LEFTOVER PLACEHOLDERS: ${[...new Set(leftover)].join(', ')}`);
} else {
  console.log('✅ All placeholders substituted');
}

await prisma.$disconnect();
