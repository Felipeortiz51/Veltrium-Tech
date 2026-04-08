import prisma from '@/lib/prisma'
import { TransactionClient } from '@/components/transactions/transaction-client'
import { getTransactions } from '@/services/transactions'
import { getAuthSession } from '@/lib/auth'
import { format } from 'date-fns'

export const dynamic = 'force-dynamic'

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const session = await getAuthSession()
  const { month } = await searchParams

  const currentMonth = month && /^\d{4}-\d{2}$/.test(month) ? month : format(new Date(), 'yyyy-MM')

  const [categories, transactions, projects] = await Promise.all([
    prisma.transactionCategory.findMany({
      where: { companyId: session.companyId },
      orderBy: { sortOrder: 'asc' }
    }),
    getTransactions(session.companyId, { monthYear: currentMonth }),
    prisma.project.findMany({
      where: { companyId: session.companyId, status: 'ACTIVE' },
      orderBy: { createdAt: 'desc' }
    })
  ])

  return (
    <TransactionClient
      transactions={transactions}
      categories={categories}
      projects={projects}
      currentMonth={currentMonth}
    />
  )
}
