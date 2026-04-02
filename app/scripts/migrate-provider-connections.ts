// Backfill profileId for existing ProviderConnection records
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

async function main() {
  const connections = await prisma.providerConnection.findMany()
  console.log(`Found ${connections.length} existing connections to migrate`)

  for (const conn of connections) {
    if (!conn.profileId || conn.profileId === "") {
      await prisma.providerConnection.update({
        where: { id: conn.id },
        data: {
          profileId: `${conn.provider}:default`,
          authType: conn.refreshToken ? "oauth" : "api_key",
          priority: 0,
        },
      })
      console.log(`Migrated: ${conn.provider} → ${conn.provider}:default`)
    }
  }

  console.log("Migration complete")
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
