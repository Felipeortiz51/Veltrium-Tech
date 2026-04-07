import { getAuthSession } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { QuotationForm } from '@/components/quotations/quotation-form'
import { getQuotationById } from '@/services/quotations'
import { redirect, notFound } from 'next/navigation'

export const dynamic = 'force-dynamic'

export default async function EditQuotationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await getAuthSession()
  if (!session?.companyId) redirect('/login')

  const quotation = await getQuotationById(id, session.companyId)
  if (!quotation) notFound()

  if (quotation.status === 'CONVERTED' || quotation.isVoided) {
    // Prevent editing converted/voided quotations
    redirect('/quotations')
  }

  const clients = await prisma.client.findMany({
    where: { companyId: session.companyId, isActive: true },
    orderBy: { name: 'asc' }
  })

  return (
    <div className="flex flex-col flex-1 h-full p-4 md:p-8 space-y-6">
      <QuotationForm initialData={quotation} clients={clients} isEdit={true} />
    </div>
  )
}
