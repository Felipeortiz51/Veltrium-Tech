/**
 * Migración segura para producción (Neon)
 * Fase 1: Agrega columnas nuevas sin borrar las viejas
 * Fase 2: Copia datos de columnas viejas a nuevas
 * Luego correr db:push:prod para eliminar columnas viejas
 */

import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('=== Migración de contactos (Neon) ===\n')

  // ── Fase 1: Agregar columnas nuevas si no existen ──────────────────────────

  console.log('Fase 1: Agregando columnas nuevas...')

  await prisma.$executeRaw`
    ALTER TABLE "Quotation"
      ADD COLUMN IF NOT EXISTS "clientContactId" TEXT,
      ADD COLUMN IF NOT EXISTS "clientContactName" TEXT
  `

  await prisma.$executeRaw`
    ALTER TABLE "Client"
      ADD COLUMN IF NOT EXISTS "giro" TEXT,
      ADD COLUMN IF NOT EXISTS "commune" TEXT,
      ADD COLUMN IF NOT EXISTS "isCompany" BOOLEAN NOT NULL DEFAULT true
  `

  // ClientContact table
  await prisma.$executeRaw`
    CREATE TABLE IF NOT EXISTS "ClientContact" (
      "id" TEXT NOT NULL,
      "clientId" TEXT NOT NULL,
      "name" TEXT NOT NULL,
      "role" TEXT,
      "phone" TEXT,
      "email" TEXT,
      "site" TEXT,
      "isDefault" BOOLEAN NOT NULL DEFAULT false,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "ClientContact_pkey" PRIMARY KEY ("id")
    )
  `

  await prisma.$executeRaw`
    CREATE INDEX IF NOT EXISTS "ClientContact_clientId_idx" ON "ClientContact"("clientId")
  `

  // DTE fields on Quotation
  await prisma.$executeRaw`
    ALTER TABLE "Quotation"
      ADD COLUMN IF NOT EXISTS "dteType" INTEGER,
      ADD COLUMN IF NOT EXISTS "dteStatus" TEXT,
      ADD COLUMN IF NOT EXISTS "siiFolio" INTEGER,
      ADD COLUMN IF NOT EXISTS "siiXmlUrl" TEXT,
      ADD COLUMN IF NOT EXISTS "siiPdfUrl" TEXT
  `

  // Quotation new fields
  await prisma.$executeRaw`
    ALTER TABLE "Quotation"
      ADD COLUMN IF NOT EXISTS "totalCost" INTEGER NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS "totalProfit" INTEGER NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS "projectId" TEXT
  `

  // QuotationItem costPrice
  await prisma.$executeRaw`
    ALTER TABLE "QuotationItem"
      ADD COLUMN IF NOT EXISTS "costPrice" INTEGER NOT NULL DEFAULT 0
  `

  console.log('  ✔ Columnas nuevas agregadas\n')

  // ── Fase 2: Copiar datos de columnas viejas ────────────────────────────────

  console.log('Fase 2: Migrando datos...')

  // Cotizaciones: clientContact → clientContactName
  const quotations = await prisma.$queryRaw<{ id: string; clientContact: string | null }[]>`
    SELECT id, "clientContact" FROM "Quotation"
    WHERE "clientContact" IS NOT NULL AND "clientContact" != ''
  `
  console.log(`  Cotizaciones con contacto: ${quotations.length}`)
  for (const q of quotations) {
    await prisma.$executeRaw`
      UPDATE "Quotation" SET "clientContactName" = ${q.clientContact} WHERE id = ${q.id}
    `
    console.log(`    ✔ Quotation ${q.id}: "${q.clientContact}"`)
  }

  // Clientes: contactName → ClientContact
  const clients = await prisma.$queryRaw<{ id: string; contactName: string | null; phone: string | null; email: string | null }[]>`
    SELECT id, "contactName", phone, email FROM "Client"
    WHERE "contactName" IS NOT NULL AND "contactName" != ''
  `
  console.log(`  Clientes con contacto: ${clients.length}`)
  for (const c of clients) {
    const existing = await prisma.$queryRaw<{ count: number }[]>`
      SELECT COUNT(*)::int as count FROM "ClientContact" WHERE "clientId" = ${c.id}
    `
    if (existing[0].count === 0) {
      const newId = `cc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
      await prisma.$executeRaw`
        INSERT INTO "ClientContact" (id, "clientId", name, phone, email, "isDefault", "createdAt")
        VALUES (${newId}, ${c.id}, ${c.contactName}, ${c.phone}, ${c.email}, true, NOW())
      `
      console.log(`    ✔ Client ${c.id}: "${c.contactName}" → ClientContact`)
    }
  }

  console.log('\n✅ Migración completada.')
  console.log('Ahora puedes correr:')
  console.log('  DATABASE_URL="..." npx prisma db push --accept-data-loss')
}

main()
  .catch(e => { console.error('❌ Error:', e); process.exit(1) })
  .finally(() => prisma.$disconnect())
