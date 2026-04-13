/**
 * Seed one test column per attribute type so the UI can be audited
 * against every code path. Re-runnable: upserts by slug.
 */
import { PrismaClient } from '@prisma/client'

const p = new PrismaClient()

const TYPES = [
  { slug: 'audit_text',         name: 'Audit text',         type: 'text' },
  { slug: 'audit_number',       name: 'Audit number',       type: 'number' },
  { slug: 'audit_checkbox',     name: 'Audit checkbox',     type: 'checkbox' },
  { slug: 'audit_date',         name: 'Audit date',         type: 'date' },
  { slug: 'audit_rating',       name: 'Audit rating',       type: 'rating', options: { max: 5 } },
  { slug: 'audit_timestamp',    name: 'Audit timestamp',    type: 'timestamp' },
  { slug: 'audit_select',       name: 'Audit select',       type: 'select', options: { choices: [
    { id: 'small',  label: 'Small',  color: '#10b981' },
    { id: 'medium', label: 'Medium', color: '#3c85ee' },
    { id: 'large',  label: 'Large',  color: '#a855f7' },
  ] } },
  { slug: 'audit_multi',        name: 'Audit multi',        type: 'multi_select', options: { choices: [
    { id: 'saas',  label: 'SaaS',        color: '#3c85ee' },
    { id: 'ai',    label: 'AI',          color: '#a855f7' },
    { id: 'open',  label: 'Open-source', color: '#10b981' },
    { id: 'ent',   label: 'Enterprise',  color: '#f59e0b' },
  ] } },
  { slug: 'audit_currency',     name: 'Audit currency',     type: 'currency', options: { code: 'EUR' } },
  { slug: 'audit_record',       name: 'Audit record',       type: 'record', options: { targetObject: 'company' } },
  { slug: 'audit_user',         name: 'Audit user',         type: 'user' },
  { slug: 'audit_status',       name: 'Audit status',       type: 'status', options: { choices: [
    { id: 'lead',        label: 'Lead',        color: '#6b7280' },
    { id: 'qualified',   label: 'Qualified',   color: '#3c85ee' },
    { id: 'negotiating', label: 'Negotiating', color: '#f59e0b' },
    { id: 'customer',    label: 'Customer',    color: '#10b981' },
  ] } },
  { slug: 'audit_location',     name: 'Audit location',     type: 'location' },
  { slug: 'audit_phone',        name: 'Audit phone',        type: 'phone_number' },
  { slug: 'audit_url',          name: 'Audit url',          type: 'url' },
]

const admin = await p.user.findFirst({ where: { role: 'ADMIN' } })
if (!admin) throw new Error('no admin')

let seq = 200
for (const t of TYPES) {
  await p.crmAttribute.upsert({
    where: { objectType_slug: { objectType: 'company', slug: t.slug } },
    create: {
      objectType: 'company',
      slug: t.slug,
      name: t.name,
      type: t.type,
      isSystem: false,
      sequence: seq++,
      options: t.options ? JSON.stringify(t.options) : null,
      createdById: admin.id,
    },
    update: {
      name: t.name,
      type: t.type,
      sequence: seq,
      options: t.options ? JSON.stringify(t.options) : null,
    },
  })
}

// Add all audit columns to the default view so we can see them all at once
const view = await p.crmSavedView.findFirst({
  where: { userId: admin.id, objectType: 'company', isDefault: true },
})
if (view) {
  const allAttrs = await p.crmAttribute.findMany({
    where: { objectType: 'company' },
    orderBy: { sequence: 'asc' },
  })
  const visible = JSON.parse(view.visibleAttributeIds)
  for (const a of allAttrs.filter(a => a.slug.startsWith('audit_'))) {
    if (!visible.includes(a.id)) visible.push(a.id)
  }
  await p.crmSavedView.update({
    where: { id: view.id },
    data: { visibleAttributeIds: JSON.stringify(visible) },
  })
}

console.log(JSON.stringify({
  seeded: TYPES.length,
  visible: JSON.parse((await p.crmSavedView.findFirst({ where: { userId: admin.id, isDefault: true } }))?.visibleAttributeIds ?? '[]').length
}, null, 2))
await p.$disconnect()
