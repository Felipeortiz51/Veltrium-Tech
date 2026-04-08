'use server'

import { revalidatePath } from 'next/cache'
import prisma from '@/lib/prisma'
import { getAuthSession } from '@/lib/auth'
import { QuotationFormValues, quotationFormSchema } from '@/lib/validators'
import { calculateQuotationTotals, getNextQuotationNumber } from '@/services/quotations'
import { emitirDte } from '@/lib/simpleapi'

// ─── Helper: resolver o crear cliente automáticamente ───────────────────────
async function resolveClient(val: QuotationFormValues, companyId: string) {
  let clientId = val.clientId && val.clientId.trim() !== '' ? val.clientId : null
  if (!clientId && val.clientName) {
    const existing = val.clientRut
      ? await prisma.client.findUnique({
          where: { rut_companyId: { rut: val.clientRut, companyId } }
        })
      : null
    if (existing) {
      clientId = existing.id
    } else {
      const newClient = await prisma.client.create({
        data: {
          name: val.clientName,
          rut: val.clientRut || null,
          email: val.clientEmail || null,
          phone: val.clientPhone || null,
          address: val.clientAddress || null,
          companyId,
        }
      })
      clientId = newClient.id
    }
  }
  return clientId
}

// ─── Helper: resolver o crear proyecto automáticamente ──────────────────────
async function resolveProject(val: QuotationFormValues, companyId: string, userId: string, clientId: string | null) {
  // Si ya viene un projectId válido, usarlo
  if (val.projectId && val.projectId.trim() !== '') return val.projectId

  // Si viene un nombre de proyecto nuevo, crearlo inline
  if (val.projectName && val.projectName.trim() !== '') {
    const newProject = await prisma.project.create({
      data: {
        name: val.projectName.trim(),
        clientId: clientId || null,
        companyId,
      }
    })
    return newProject.id
  }

  return null
}

// ─── Helper: mapear ítems para create ───────────────────────────────────────
function mapItems(items: any[]) {
  return items.map(i => ({
    order: i.order,
    description: i.description,
    unit: i.unit,
    quantity: i.quantity,
    unitPrice: i.unitPrice,
    costPrice: i.costPrice || 0,
    discountPct: i.discountPct,
    totalItem: i.totalItem,
  }))
}

// ─── CREAR COTIZACIÓN ────────────────────────────────────────────────────────
export async function createQuotationAction(data: QuotationFormValues) {
  try {
    const session = await getAuthSession()
    if (!session?.companyId || !session?.userId) return { success: false, error: 'No autorizado' }

    const parsed = quotationFormSchema.safeParse(data)
    if (!parsed.success) return { success: false, error: 'Datos inválidos', fields: parsed.error.flatten().fieldErrors }

    const val = parsed.data
    const number = await getNextQuotationNumber(session.companyId)
    const { items, subtotalNeto, ivaAmount, totalAmount, totalCost, totalProfit } = calculateQuotationTotals(val.items, 0)
    const validUntil = val.validUntil || new Date(val.issueDate.getTime() + val.validityDays * 24 * 60 * 60 * 1000)

    const clientId = await resolveClient(val, session.companyId)
    const projectId = await resolveProject(val, session.companyId, session.userId, clientId)

    const newQuotation = await prisma.quotation.create({
      data: {
        number,
        companyId: session.companyId,
        createdById: session.userId,
        issueDate: val.issueDate,
        validUntil,
        validityDays: val.validityDays,
        projectId,
        clientId,
        clientName: val.clientName,
        clientRut: val.clientRut,
        clientContactId: val.clientContactId && val.clientContactId !== 'none' ? val.clientContactId : null,
          clientContactName: val.clientContactName || null,
        clientEmail: val.clientEmail,
        clientPhone: val.clientPhone,
        clientAddress: val.clientAddress,
        equipmentName: val.equipmentName,
        serialNumber: val.serialNumber,
        comments: val.comments,
        paymentTerms: val.paymentTerms,
        executionDays: val.executionDays,
        warrantyDays: val.warrantyDays,
        excludes: val.excludes,
        bankDetails: val.bankDetails,
        subtotalNeto,
        ivaAmount,
        discountAmount: 0,
        totalAmount,
        totalCost,
        totalProfit,
        items: { create: mapItems(items) }
      }
    })

    revalidatePath('/quotations')
    return { success: true, data: newQuotation }
  } catch (error) {
    console.error('Error al crear cotización:', error)
    return { success: false, error: 'Error del servidor al crear cotización' }
  }
}

// ─── EDITAR COTIZACIÓN ───────────────────────────────────────────────────────
export async function updateQuotationAction(id: string, data: QuotationFormValues) {
  try {
    const session = await getAuthSession()
    if (!session?.companyId) return { success: false, error: 'No autorizado' }

    const parsed = quotationFormSchema.safeParse(data)
    if (!parsed.success) return { success: false, error: 'Datos inválidos' }

    const val = parsed.data

    const existing = await prisma.quotation.findUnique({ where: { id, companyId: session.companyId } })
    if (!existing) return { success: false, error: 'Cotización no encontrada' }
    if (existing.status === 'CONVERTED') return { success: false, error: 'Cotizaciones convertidas no se pueden editar.' }
    if (existing.isVoided) return { success: false, error: 'Cotización anulada no se puede editar.' }

    const { items, subtotalNeto, ivaAmount, totalAmount, totalCost, totalProfit } = calculateQuotationTotals(val.items, 0)
    const validUntil = val.validUntil || new Date(val.issueDate.getTime() + val.validityDays * 24 * 60 * 60 * 1000)

    const clientId = await resolveClient(val, session.companyId)
    const projectId = await resolveProject(val, session.companyId, session.userId!, clientId)

    const updated = await prisma.$transaction(async (tx) => {
      await tx.quotationItem.deleteMany({ where: { quotationId: id } })
      return await tx.quotation.update({
        where: { id },
        data: {
          issueDate: val.issueDate,
          validUntil,
          validityDays: val.validityDays,
          projectId,
          clientId,
          clientName: val.clientName,
          clientRut: val.clientRut,
          clientContactId: val.clientContactId && val.clientContactId !== 'none' ? val.clientContactId : null,
          clientContactName: val.clientContactName || null,
          clientEmail: val.clientEmail,
          clientPhone: val.clientPhone,
          clientAddress: val.clientAddress,
          equipmentName: val.equipmentName,
          serialNumber: val.serialNumber,
          comments: val.comments,
          paymentTerms: val.paymentTerms,
          executionDays: val.executionDays,
          warrantyDays: val.warrantyDays,
          excludes: val.excludes,
          bankDetails: val.bankDetails,
          subtotalNeto,
          ivaAmount,
          discountAmount: 0,
          totalAmount,
          totalCost,
          totalProfit,
          items: { create: mapItems(items) }
        }
      })
    })

    revalidatePath('/quotations')
    return { success: true, data: updated }
  } catch (error) {
    console.error('Error al actualizar cotización:', error)
    return { success: false, error: 'Error del servidor' }
  }
}

// ─── ELIMINAR (SOFT DELETE) ──────────────────────────────────────────────────
export async function deleteQuotationAction(id: string) {
  try {
    const session = await getAuthSession()
    if (!session?.companyId) return { success: false, error: 'No autorizado' }

    const existing = await prisma.quotation.findUnique({ where: { id, companyId: session.companyId } })
    if (!existing) return { success: false, error: 'No encontrada' }
    if (existing.status !== 'DRAFT') return { success: false, error: 'Solo puedes eliminar cotizaciones en DRAFT' }

    await prisma.quotation.update({
      where: { id },
      data: { isVoided: true, voidReason: 'Eliminada por el usuario (Soft Delete)' }
    })

    revalidatePath('/quotations')
    return { success: true }
  } catch (error) {
    return { success: false, error: 'Error del servidor' }
  }
}

// ─── DUPLICAR ────────────────────────────────────────────────────────────────
export async function duplicateQuotationAction(id: string) {
  try {
    const session = await getAuthSession()
    if (!session?.companyId || !session?.userId) return { success: false, error: 'No autorizado' }

    const original = await prisma.quotation.findUnique({
      where: { id, companyId: session.companyId },
      include: { items: true }
    })
    if (!original) return { success: false, error: 'No encontrada' }

    const newNumber = await getNextQuotationNumber(session.companyId)
    const today = new Date()
    const validUntil = new Date(today.getTime() + original.validityDays * 24 * 60 * 60 * 1000)
    const { items, subtotalNeto, ivaAmount, totalAmount, totalCost, totalProfit } = calculateQuotationTotals(original.items, original.discountAmount)

    const duplicated = await prisma.quotation.create({
      data: {
        number: newNumber,
        status: 'DRAFT',
        issueDate: today,
        validUntil,
        validityDays: original.validityDays,
        projectId: original.projectId,
        clientId: original.clientId,
        clientContactId: original.clientContactId,
        clientName: original.clientName,
        clientRut: original.clientRut,
        clientContactName: original.clientContactName,
        clientEmail: original.clientEmail,
        clientPhone: original.clientPhone,
        clientAddress: original.clientAddress,
        equipmentName: original.equipmentName,
        serialNumber: original.serialNumber,
        comments: original.comments,
        paymentTerms: original.paymentTerms,
        executionDays: original.executionDays,
        warrantyDays: original.warrantyDays,
        excludes: original.excludes,
        bankDetails: original.bankDetails,
        subtotalNeto,
        ivaAmount,
        discountAmount: original.discountAmount,
        totalAmount,
        totalCost,
        totalProfit,
        companyId: session.companyId,
        createdById: session.userId,
        items: { create: mapItems(items) }
      }
    })

    revalidatePath('/quotations')
    return { success: true, data: duplicated }
  } catch (error) {
    return { success: false, error: 'Error del servidor' }
  }
}

// ─── CAMBIAR ESTADO ──────────────────────────────────────────────────────────
export async function changeQuotationStatusAction(id: string, newStatus: string) {
  try {
    const session = await getAuthSession()
    if (!session?.companyId) return { success: false, error: 'No autorizado' }

    const existing = await prisma.quotation.findUnique({ where: { id, companyId: session.companyId } })
    if (!existing) return { success: false, error: 'No encontrada' }
    if (existing.status === 'CONVERTED') return { success: false, error: 'No puedes cambiar estado de una cotización convertida.' }

    let validUntil = existing.validUntil
    if (newStatus === 'EXPIRED' && existing.validUntil > new Date()) {
      validUntil = new Date(Date.now() - 24 * 60 * 60 * 1000)
    }

    await prisma.quotation.update({ where: { id }, data: { status: newStatus as any, validUntil } })

    revalidatePath('/quotations')
    return { success: true }
  } catch (error) {
    return { success: false, error: 'Error del servidor' }
  }
}

// ─── CONVERTIR A FACTURA + EGRESO DE COSTOS ──────────────────────────────────
export async function convertToTransactionAction(id: string) {
  try {
    const session = await getAuthSession()
    if (!session?.companyId || !session?.userId) return { success: false, error: 'No autorizado' }

    const quotation = await prisma.quotation.findUnique({
      where: { id, companyId: session.companyId },
      include: { items: true }
    })
    if (!quotation) return { success: false, error: 'Cotización no encontrada' }
    if (quotation.status === 'CONVERTED') return { success: false, error: 'Ya fue convertida.' }

    const incomeCategory = await prisma.transactionCategory.findFirst({
      where: { companyId: session.companyId, type: 'INCOME' }
    })
    if (!incomeCategory) return { success: false, error: 'No existe una categoría de Ingreso. Créala primero.' }

    // Buscar categoría de EGRESO para costos (COGS)
    const expenseCategory = await prisma.transactionCategory.findFirst({
      where: { companyId: session.companyId, type: 'EXPENSE' }
    })

    const monthYear = `${quotation.issueDate.getFullYear()}-${String(quotation.issueDate.getMonth() + 1).padStart(2, '0')}`

    const result = await prisma.$transaction(async (tx) => {
      // 1. INGRESO: monto total de la venta
      const incomeTrx = await tx.transaction.create({
        data: {
          date: new Date(),
          type: 'INCOME',
          categoryId: incomeCategory.id,
          description: `Cotización #${quotation.number} - ${quotation.clientName}`,
          amount: quotation.totalAmount,
          netAmount: quotation.subtotalNeto,
          taxAmount: quotation.ivaAmount,
          documentType: 'INVOICE',
          paymentMethod: 'TRANSFER',
          status: 'PENDING',
          currency: 'CLP',
          clientId: quotation.clientId,
          clientSupplier: quotation.clientName,
          projectId: quotation.projectId,
          monthYear,
          companyId: session.companyId,
          createdById: session.userId!,
        }
      })

      // 2. EGRESO: costo interno de repuestos (solo si hay costos registrados)
      let expenseTrxId: string | null = null
      if (expenseCategory && quotation.totalCost > 0) {
        const expenseTrx = await tx.transaction.create({
          data: {
            date: new Date(),
            type: 'EXPENSE',
            categoryId: expenseCategory.id,
            description: `Costo repuestos/materiales — Cot. #${quotation.number} - ${quotation.clientName}`,
            amount: quotation.totalCost,
            netAmount: quotation.totalCost,
            taxAmount: 0,
            documentType: 'NO_DOCUMENT',
            paymentMethod: 'TRANSFER',
            status: 'PENDING',
            currency: 'CLP',
            clientSupplier: quotation.clientName,
            projectId: quotation.projectId,
            monthYear,
            companyId: session.companyId,
            createdById: session.userId!,
          }
        })
        expenseTrxId = expenseTrx.id
      }

      // 3. Marcar cotización como CONVERTED
      await tx.quotation.update({
        where: { id },
        data: { status: 'CONVERTED', convertedToTransactionId: incomeTrx.id }
      })

      return { incomeTrxId: incomeTrx.id, expenseTrxId }
    })

    revalidatePath('/quotations')
    revalidatePath('/transactions')
    revalidatePath('/projects')
    return { success: true, ...result }
  } catch (error) {
    console.error('Error al convertir:', error)
    return { success: false, error: 'Error del servidor al convertir' }
  }
}

export async function emitDteAction(quotationId: string, dteType: 33 | 34) {
  try {
    const session = await getAuthSession()

    const quotation = await prisma.quotation.findUnique({
      where: { id: quotationId, companyId: session.companyId },
      include: { items: true, client: true }
    })

    if (!quotation) return { success: false, error: 'Cotización no encontrada.' }
    if (quotation.isVoided) return { success: false, error: 'La cotización está anulada.' }
    if (quotation.siiFolio) return { success: false, error: `Ya tiene folio SII asignado: ${quotation.siiFolio}` }

    const clientRut = quotation.clientRut || quotation.client?.rut
    if (!clientRut) {
      return { success: false, error: 'El cliente no tiene RUT. Actualízalo en CRM antes de emitir.' }
    }

    const clientGiro = quotation.client?.giro || undefined
    const clientCommune = quotation.client?.commune || undefined
    const clientCity = quotation.client?.city || undefined
    const clientAddress = quotation.clientAddress || quotation.client?.address || undefined
    const clientEmail = quotation.clientEmail || quotation.client?.email || undefined

    if (!clientGiro) {
      return { success: false, error: 'El cliente no tiene giro registrado. Actualízalo en CRM (requerido por SII).' }
    }
    if (!clientCommune) {
      return { success: false, error: 'El cliente no tiene comuna registrada. Actualízalo en CRM (requerido por SII).' }
    }

    const detalles = quotation.items.map(item => ({
      nombre: item.description,
      cantidad: item.quantity,
      precioUnitario: item.unitPrice,
      descuentoPct: item.discountPct,
    }))

    const dte = await emitirDte({
      tipoDte: dteType,
      receptor: {
        rut: clientRut,
        razonSocial: quotation.clientName,
        giro: clientGiro,
        direccion: clientAddress,
        comuna: clientCommune,
        ciudad: clientCity,
        email: clientEmail,
      },
      detalles,
      referencia: quotation.number,
    })

    await prisma.quotation.update({
      where: { id: quotationId },
      data: {
        dteType,
        dteStatus: dte.estado,
        siiFolio: dte.folio,
        siiXmlUrl: dte.xmlUrl,
        siiPdfUrl: dte.pdfUrl,
      }
    })

    revalidatePath('/quotations')
    return { success: true, folio: dte.folio, pdfUrl: dte.pdfUrl }
  } catch (error: any) {
    console.error('emitDteAction error:', error)
    return { success: false, error: error.message || 'Error al emitir DTE.' }
  }
}
