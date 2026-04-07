import { getAuthSession } from '@/lib/auth'
import { getQuotations, getQuotationStats } from '@/services/quotations'
import { QuotationClient } from '@/components/quotations/quotation-client'
import { redirect } from 'next/navigation'

export const dynamic = 'force-dynamic'

export default async function QuotationsPage() {
  const session = await getAuthSession()
  if (!session?.companyId) redirect('/login')

  const quotations = await getQuotations(session.companyId)
  
  // Stats para el mes actual
  const currentMonthStr = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`
  const stats = await getQuotationStats(session.companyId, currentMonthStr)

  return (
    <div className="flex flex-col flex-1 h-full p-4 md:p-8 space-y-6">
      <QuotationClient initialQuotations={quotations} stats={stats} />
    </div>
  )
}
