import { getAuthSession } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { QuotationForm } from '@/components/quotations/quotation-form'
import { redirect } from 'next/navigation'

export const dynamic = 'force-dynamic'

export default async function NewQuotationPage() {
  const session = await getAuthSession()
  if (!session?.companyId) redirect('/login')

  const clients = await prisma.client.findMany({
    where: { companyId: session.companyId, isActive: true },
    orderBy: { name: 'asc' }
  })

  return (
    <div className="flex flex-col flex-1 h-full p-4 md:p-8 space-y-6">
      <QuotationForm clients={clients} isEdit={false} />
    </div>
  )
}
