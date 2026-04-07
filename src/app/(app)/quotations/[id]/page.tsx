import { getAuthSession } from '@/lib/auth'
import { getQuotationById } from '@/services/quotations'
import { redirect, notFound } from 'next/navigation'
import { QuotationDocument } from '@/components/quotations/quotation-document'

export const dynamic = 'force-dynamic'

export default async function QuotationViewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await getAuthSession()
  if (!session?.companyId) redirect('/login')

  const quotation = await getQuotationById(id, session.companyId)
  if (!quotation) notFound()

  return (
    <div className="flex flex-col flex-1 h-full p-4 md:p-8 space-y-6 bg-slate-50 min-h-screen">
      <QuotationDocument quotation={quotation} />
    </div>
  )
}
