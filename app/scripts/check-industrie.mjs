import { PrismaClient } from '@prisma/client'
const p = new PrismaClient()
const attr = await p.crmAttribute.findFirst({ where: { slug: 'industrie' } })
console.log('attr:', JSON.stringify(attr, null, 2))
const vals = await p.crmAttributeValue.findMany({ where: { attributeId: attr.id } })
console.log('values:', JSON.stringify(vals, null, 2))
await p.$disconnect()
