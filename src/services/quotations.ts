import prisma from '@/lib/prisma'
import { Prisma, QuotationStatus } from '@prisma/client'

export async function getNextQuotationNumber(companyId: string) {
  const currentYear = new Date().getFullYear()
  
  // Encontrar la última cotización del año actual para esta empresa
  const lastQuotation = await prisma.quotation.findFirst({
    where: {
      companyId,
      number: {
        startsWith: `VT-${currentYear}-`,
      },
    },
    orderBy: {
      number: 'desc',
    },
  })

  let nextSequence = 1
  if (lastQuotation && lastQuotation.number) {
    const parts = lastQuotation.number.split('-')
    if (parts.length === 3) {
      const sequenceStr = parts[2]
      nextSequence = parseInt(sequenceStr, 10) + 1
    }
  }

  // Formato: VT-YYYY-NNN (ej: VT-2026-001)
  const paddedSequence = nextSequence.toString().padStart(3, '0')
  return `VT-${currentYear}-${paddedSequence}`
}

export function calculateQuotationTotals(items: any[], globalDiscountAmount: number = 0) {
  let sumTotalItems = 0

  const calculatedItems = items.map((item) => {
    // totalItem = quantity * unitPrice * (1 - discountPct)
    const rawTotal = item.quantity * item.unitPrice
    const discountValue = rawTotal * (item.discountPct || 0)
    const totalItem = Math.round(rawTotal - discountValue)
    
    sumTotalItems += totalItem

    return {
      ...item,
      totalItem,
    }
  })

  // subtotalNeto = SUM(totalItem) - discountAmount
  const subtotalNeto = sumTotalItems - globalDiscountAmount
  
  // Si subtotalNeto es negativo por algún motivo, ajustarlo a 0
  const validSubtotalNeto = subtotalNeto > 0 ? subtotalNeto : 0

  // ivaAmount = ROUND(subtotalNeto * 0.19)
  const ivaAmount = Math.round(validSubtotalNeto * 0.19)

  // totalAmount = subtotalNeto + ivaAmount
  const totalAmount = validSubtotalNeto + ivaAmount

  return {
    items: calculatedItems,
    subtotalNeto: validSubtotalNeto,
    ivaAmount,
    totalAmount,
    discountAmount: globalDiscountAmount
  }
}

interface GetQuotationsFilters {
  status?: QuotationStatus
  month?: string // formato YYYY-MM
  search?: string // búsqueda por número o nombre de cliente
}

export async function getQuotations(companyId: string, filters?: GetQuotationsFilters) {
  const where: Prisma.QuotationWhereInput = {
    companyId,
    // NO MOSTRAR ANULADAS A MENOS QUE SEA EXPLÍCITO (o mantenemos soft delete oculto por defecto)
    isVoided: false,
  }

  if (filters?.status) {
    where.status = filters.status
  }

  if (filters?.month) {
    // Month is "YYYY-MM"
    const [year, month] = filters.month.split('-')
    const startDate = new Date(parseInt(year), parseInt(month) - 1, 1)
    const endDate = new Date(parseInt(year), parseInt(month), 0, 23, 59, 59, 999)
    where.issueDate = {
      gte: startDate,
      lte: endDate,
    }
  }

  if (filters?.search) {
    const searchTerms = filters.search.trim()
    where.OR = [
      { number: { contains: searchTerms, mode: 'insensitive' } },
      { clientName: { contains: searchTerms, mode: 'insensitive' } },
    ]
  }

  return await prisma.quotation.findMany({
    where,
    orderBy: { issueDate: 'desc' },
  })
}

export async function getQuotationById(id: string, companyId: string) {
  return await prisma.quotation.findUnique({
    where: {
      id,
      companyId, // Asegura que pertenece a la empresa actual
      isVoided: false,
    },
    include: {
      items: {
        orderBy: { order: 'asc' },
      },
    },
  })
}

export async function getQuotationStats(companyId: string, monthStr?: string) {
  const where: Prisma.QuotationWhereInput = {
    companyId,
    isVoided: false,
  }

  if (monthStr) {
    const [year, month] = monthStr.split('-')
    const startDate = new Date(parseInt(year), parseInt(month) - 1, 1)
    const endDate = new Date(parseInt(year), parseInt(month), 0, 23, 59, 59, 999)
    where.issueDate = {
      gte: startDate,
      lte: endDate,
    }
  }

  // Agrupamos y contamos
  const quotations = await prisma.quotation.findMany({
    where,
    select: {
      status: true,
      totalAmount: true,
    },
  })

  let totalCount = 0
  let totalAmount = 0
  let approvedCount = 0

  quotations.forEach((q) => {
    totalCount++
    if (q.status !== 'REJECTED' && q.status !== 'DRAFT') {
      // Sumamos amount para las activas enviadas/aprobadas/convertidas/etc? 
      // El prompt dice "totalAmount sumado". Sumamos todo o solo aprobadas? "totalAmount sumado". Sumaremos todo por ahora, o preferible solo lo emitido (excluyendo rejected).
      // Sumemos todas menos las rechazadas y draft para un monto válido, o simplemente todas.
    }
    // Para simplificar, "totalAmount sumado" generalmente es de todo lo listado
    totalAmount += q.totalAmount

    if (q.status === 'APPROVED' || q.status === 'CONVERTED') {
      approvedCount++
    }
  })

  // tasa de aprobación calculada como cotizaciones (APPROVED + CONVERTED) / total del mes en porcentaje.
  // Excluimos DRAFT de la tasa de aprobación para que sea más real? O las incluimos en el totalCount. El prompt dice "cotizaciones APPROVED / total del mes"
  const approvalRate = totalCount > 0 ? (approvedCount / totalCount) * 100 : 0

  return {
    totalCount,
    totalAmount,
    approvalRate: Math.round(approvalRate),
  }
}
