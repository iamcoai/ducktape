import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
const p = new PrismaClient()
const hash = await bcrypt.hash('cocreators2026', 10)
const u = await p.user.update({
  where: { email: 'info@co-creatie.ai' },
  data: { passwordHash: hash },
  select: { id: true, email: true, role: true }
}).catch(async (e) => {
  const all = await p.user.findMany({ select: { id:true, email:true, role:true }, take: 10 })
  return { error: String(e), users: all }
})
console.log(JSON.stringify(u, null, 2))
await p.$disconnect()
