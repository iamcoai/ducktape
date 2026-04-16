/**
 * Seed the default CrmAttribute definitions for the "company" objectType
 * plus a default CrmSavedView per admin user, plus a few demo companies
 * with populated values so the spreadsheet has content on first load.
 *
 * Re-runnable: uses upsert semantics on (objectType, slug).
 */
import { PrismaClient } from '@prisma/client'

const p = new PrismaClient()

// System attributes map to native Contact columns. Custom attributes live in
// CrmAttributeValue. The UI renders both transparently via the merged row.
const COMPANY_ATTRS = [
  { slug: 'company',              name: 'Company',              type: 'text',         isSystem: true,  systemField: 'name',                 icon: 'building-2',     sequence: 0 },
  { slug: 'description',          name: 'Description',          type: 'text',         isSystem: true,  systemField: 'description',          icon: 'align-left',     sequence: 10, aiConfig: { mode: 'web_research', prompt: 'Write a one-sentence description of this company based on its domain.' } },
  { slug: 'primary_location',     name: 'Primary location',     type: 'location',     isSystem: true,  systemField: 'country',              icon: 'map-pin',        sequence: 20 },
  { slug: 'foundation_date',      name: 'Foundation date',      type: 'date',         isSystem: true,  systemField: 'foundationDate',       icon: 'calendar',       sequence: 30 },
  { slug: 'twitter_follower_count', name: 'Twitter followers',  type: 'number',       isSystem: true,  systemField: 'twitterFollowerCount', icon: 'users',          sequence: 40, aiConfig: { mode: 'web_research', prompt: 'Look up the current Twitter follower count for this handle.' } },
  { slug: 'twitter',              name: 'Twitter',              type: 'url',          isSystem: true,  systemField: 'twitter',              icon: 'twitter',        sequence: 50 },
  { slug: 'linkedin',             name: 'LinkedIn',             type: 'url',          isSystem: true,  systemField: 'linkedin',             icon: 'linkedin',       sequence: 60 },
  { slug: 'domains',              name: 'Domains',              type: 'multi_select', isSystem: true,  systemField: 'domains',              icon: 'globe',          sequence: 70 },
  { slug: 'estimated_arr',        name: 'Estimated ARR',        type: 'currency',     isSystem: true,  systemField: 'estimatedArr',         icon: 'banknote',       sequence: 80, options: { code: 'EUR' } },
  { slug: 'funding_raised',       name: 'Funding raised',       type: 'currency',     isSystem: true,  systemField: 'fundingRaised',        icon: 'piggy-bank',     sequence: 90, options: { code: 'EUR' } },
  { slug: 'last_interaction',     name: 'Last interaction',     type: 'timestamp',    isSystem: true,  systemField: 'lastInteractionAt',    icon: 'clock',          sequence: 100 },
  { slug: 'connection_strength',  name: 'Connection strength',  type: 'rating',       isSystem: true,  systemField: 'connectionStrength',   icon: 'star',           sequence: 110, options: { max: 5 } },
  { slug: 'owner',                name: 'Owner',                type: 'user',         isSystem: true,  systemField: 'userId',               icon: 'user-circle',    sequence: 120 },
  { slug: 'created_at',           name: 'Created at',           type: 'timestamp',    isSystem: true,  systemField: 'createdAt',            icon: 'calendar-plus',  sequence: 130 },
]

async function main() {
  // Pick an admin user to own the attributes / default view
  const admin = await p.user.findFirst({ where: { role: 'ADMIN' }, orderBy: { createdAt: 'asc' } })
  if (!admin) throw new Error('No admin user found — run setup first')

  // Upsert attribute definitions
  const attrIds = []
  for (const a of COMPANY_ATTRS) {
    const saved = await p.crmAttribute.upsert({
      where: { objectType_slug: { objectType: 'company', slug: a.slug } },
      create: {
        objectType: 'company',
        slug: a.slug,
        name: a.name,
        type: a.type,
        isSystem: a.isSystem ?? false,
        systemField: a.systemField ?? null,
        sequence: a.sequence ?? 0,
        options: a.options ? JSON.stringify(a.options) : null,
        aiConfig: a.aiConfig ? JSON.stringify(a.aiConfig) : null,
        icon: a.icon ?? null,
        createdById: admin.id,
      },
      update: {
        name: a.name,
        type: a.type,
        isSystem: a.isSystem ?? false,
        systemField: a.systemField ?? null,
        sequence: a.sequence ?? 0,
        options: a.options ? JSON.stringify(a.options) : null,
        aiConfig: a.aiConfig ? JSON.stringify(a.aiConfig) : null,
        icon: a.icon ?? null,
      },
      select: { id: true, slug: true },
    })
    attrIds.push(saved)
  }

  // Default view for every user who does not yet have one for "company"
  const DEFAULT_VISIBLE = [
    'company',
    'description',
    'primary_location',
    'foundation_date',
    'twitter_follower_count',
    'twitter',
  ]
  const visibleIds = DEFAULT_VISIBLE
    .map(slug => attrIds.find(a => a.slug === slug)?.id)
    .filter(Boolean)

  const users = await p.user.findMany({ select: { id: true } })
  for (const u of users) {
    const existing = await p.crmSavedView.findFirst({
      where: { userId: u.id, objectType: 'company', isDefault: true },
    })
    if (!existing) {
      await p.crmSavedView.create({
        data: {
          userId: u.id,
          objectType: 'company',
          name: 'All companies',
          isDefault: true,
          visibleAttributeIds: JSON.stringify(visibleIds),
          sort: JSON.stringify([{ attrId: attrIds.find(a => a.slug === 'twitter_follower_count')?.id, dir: 'desc' }]),
        },
      })
    }
  }

  // Demo companies (idempotent by name + admin owner)
  const DEMO = [
    { name: 'Linear',     description: 'Issue tracking built for modern software teams.',      foundationDate: new Date('2019-06-01'), twitter: 'linear',      twitterFollowerCount: 147300, linkedin: 'linear',      domains: ['linear.app'],       country: 'USA',         estimatedArr: 100_000_000 },
    { name: 'Figma',      description: 'Collaborative interface design tool.',                 foundationDate: new Date('2012-10-01'), twitter: 'figma',       twitterFollowerCount: 456200, linkedin: 'figma',       domains: ['figma.com'],        country: 'USA',         estimatedArr: 600_000_000 },
    { name: 'Vercel',     description: 'Frontend cloud for frameworks and static sites.',      foundationDate: new Date('2015-12-01'), twitter: 'vercel',      twitterFollowerCount: 312000, linkedin: 'vercel',      domains: ['vercel.com'],       country: 'USA',         estimatedArr: 150_000_000 },
    { name: 'Anthropic',  description: 'AI safety research company building Claude.',          foundationDate: new Date('2021-01-01'), twitter: 'anthropicai', twitterFollowerCount: 240000, linkedin: 'anthropic',   domains: ['anthropic.com'],    country: 'USA',         estimatedArr: 850_000_000 },
    { name: 'Supabase',   description: 'Open-source Firebase alternative.',                    foundationDate: new Date('2020-01-01'), twitter: 'supabase',    twitterFollowerCount: 159800, linkedin: 'supabase',    domains: ['supabase.com'],     country: 'Singapore',   estimatedArr: 40_000_000 },
    { name: 'COCREATORS BV', description: 'Onafhankelijke verzekeringsmakelaar voor de zonne-energiesector.', foundationDate: new Date('1991-06-15'), twitter: 'cocreatorsbv', twitterFollowerCount: 1240, linkedin: 'cocreators', domains: ['cocreators.com', 'cocreators.nl'], country: 'Nederland', estimatedArr: 12_000_000 },
  ]
  for (const d of DEMO) {
    const existing = await p.contact.findFirst({ where: { name: d.name, isCompany: true } })
    if (existing) {
      await p.contact.update({
        where: { id: existing.id },
        data: {
          description: d.description,
          foundationDate: d.foundationDate,
          twitter: d.twitter,
          twitterFollowerCount: d.twitterFollowerCount,
          linkedin: d.linkedin,
          domains: JSON.stringify(d.domains),
          country: d.country,
          estimatedArr: d.estimatedArr,
        },
      })
    } else {
      await p.contact.create({
        data: {
          name: d.name,
          type: 'company',
          isCompany: true,
          isCustomer: true,
          description: d.description,
          foundationDate: d.foundationDate,
          twitter: d.twitter,
          twitterFollowerCount: d.twitterFollowerCount,
          linkedin: d.linkedin,
          domains: JSON.stringify(d.domains),
          country: d.country,
          estimatedArr: d.estimatedArr,
          userId: admin.id,
        },
      })
    }
  }

  const summary = {
    attributes: attrIds.length,
    views: await p.crmSavedView.count({ where: { objectType: 'company' } }),
    companies: await p.contact.count({ where: { isCompany: true } }),
  }
  console.log(JSON.stringify(summary, null, 2))
  await p.$disconnect()
}

main().catch(async (e) => {
  console.error(e)
  await p.$disconnect()
  process.exit(1)
})
