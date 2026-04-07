'use server'

import { revalidatePath } from 'next/cache'
import prisma from '@/lib/prisma'
import { getAuthSession } from '@/lib/auth'
import { QuotationFormValues, quotationFormSchema } from '@/lib/validators'
import { calculateQuotationTotals, getNextQuotationNumber } from '@/services/quotations'
import { QuotationStatus, TransactionType, DocumentType } from '@prisma/client'

export async function createQuotationAction(data: QuotationFormValues) {
  try {
    const session = await getAuthSession()
    if (!session?.companyId || !session?.userId) {
      return { success: false, error: 'No autorizado' }
    }

    const parsed = quotationFormSchema.safeParse(data)
    if (!parsed.success) {
      return { success: false, error: 'Datos inválidos', fields: parsed.error.flatten().fieldErrors }
    }

    const val = parsed.data

    // Generar nuevo N°
    const number = await getNextQuotationNumber(session.companyId)

    // Calcular totales
    const { items, subtotalNeto, ivaAmount, totalAmount } = calculateQuotationTotals(val.items, 0)

    // Calcular validUntil en base a issueDate + validityDays
    const validUntil = val.validUntil || new Date(val.issueDate.getTime() + val.validityDays * 24 * 60 * 60 * 1000)

    // Resolver cliente: si ya viene un clientId del CRM lo usamos,
    // si no, buscamos por RUT o creamos uno nuevo en el CRM automáticamente.
    let clientId = val.clientId && val.clientId.trim() !== '' ? val.clientId : null

    if (!clientId && val.clientName) {
      // Intentar encontrar cliente existente por RUT (si viene)
      let existingClient = val.clientRut
        ? await prisma.client.findUnique({
            where: { rut_companyId: { rut: val.clientRut, companyId: session.companyId } }
          })
        : null

      if (existingClient) {
        clientId = existingClient.id
      } else {
        // Crear nuevo cliente en el CRM
        const newClient = await prisma.client.create({
          data: {
            name: val.clientName,
            rut: val.clientRut || null,
            contactName: val.clientContact || null,
            email: val.clientEmail || null,
            phone: val.clientPhone || null,
            address: val.clientAddress || null,
            companyId: session.companyId,
          }
        })
        clientId = newClient.id
      }
    }

    const newQuotation = await prisma.quotation.create({
      data: {
        number,
        companyId: session.companyId,
        createdById: session.userId,
        // status se mantiene DRAFT por defecto en prisma
        issueDate: val.issueDate,
        validUntil,
        validityDays: val.validityDays,

        clientId,
        clientName: val.clientName,
        clientRut: val.clientRut,
        clientContact: val.clientContact,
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

        items: {
          create: items.map(i => ({
            order: i.order,
            description: i.description,
            unit: i.unit,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            discountPct: i.discountPct,
            totalItem: i.totalItem,
          }))
        }
      }
    })

    revalidatePath('/quotations')
    return { success: true, data: newQuotation }

  } catch (error) {
    console.error('Error al crear cotización:', error)
    return { success: false, error: 'Error del servidor al crear cotización' }
  }
}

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

    // Recalcular
    const { items, subtotalNeto, ivaAmount, totalAmount } = calculateQuotationTotals(val.items, 0)
    const validUntil = val.validUntil || new Date(val.issueDate.getTime() + val.validityDays * 24 * 60 * 60 * 1000)

    // Resolver cliente: si ya viene un clientId del CRM lo usamos,
    // si no, buscamos por RUT o creamos uno nuevo en el CRM automáticamente.
    let clientId = val.clientId && val.clientId.trim() !== '' ? val.clientId : null

    if (!clientId && val.clientName) {
      let existingClient = val.clientRut
        ? await prisma.client.findUnique({
            where: { rut_companyId: { rut: val.clientRut, companyId: session.companyId } }
          })
        : null

      if (existingClient) {
        clientId = existingClient.id
      } else {
        const newClient = await prisma.client.create({
          data: {
            name: val.clientName,
            rut: val.clientRut || null,
            contactName: val.clientContact || null,
            email: val.clientEmail || null,
            phone: val.clientPhone || null,
            address: val.clientAddress || null,
            companyId: session.companyId,
          }
        })
        clientId = newClient.id
      }
    }

    // Actualizar: por la complejidad de items, eliminamos los actuales y recreamos. En producción se puede usar upsert, pero deleteMany + create es más limpio para grids pequeños
    const updated = await prisma.$transaction(async (tx) => {
      await tx.quotationItem.deleteMany({ where: { quotationId: id } })

      return await tx.quotation.update({
        where: { id },
        data: {
          issueDate: val.issueDate,
          validUntil,
          validityDays: val.validityDays,

          clientId,
          clientName: val.clientName,
          clientRut: val.clientRut,
          clientContact: val.clientContact,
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
          discountAmount: 0, // Si quieres extender para global discount
          totalAmount,

          items: {
            create: items.map(i => ({
              order: i.order,
              description: i.description,
              unit: i.unit,
              quantity: i.quantity,
              unitPrice: i.unitPrice,
              discountPct: i.discountPct,
              totalItem: i.totalItem,
            }))
          }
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

export async function deleteQuotationAction(id: string) {
  try {
    const session = await getAuthSession()
    if (!session?.companyId) return { success: false, error: 'No autorizado' }

    const existing = await prisma.quotation.findUnique({ where: { id, companyId: session.companyId } })
    if (!existing) return { success: false, error: 'No encontrada' }
    
    if (existing.status !== 'DRAFT') {
      return { success: false, error: 'Solo puedes eliminar cotizaciones en DRAFT' }
    }

    // Soft delete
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

    const { items, subtotalNeto, ivaAmount, totalAmount } = calculateQuotationTotals(original.items, original.discountAmount)

    const duplicated = await prisma.quotation.create({
      data: {
        number: newNumber,
        status: 'DRAFT',
        issueDate: today,
        validUntil,
        validityDays: original.validityDays,

        clientId: original.clientId,
        clientName: original.clientName,
        clientRut: original.clientRut,
        clientContact: original.clientContact,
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

        companyId: session.companyId,
        createdById: session.userId,

        items: {
          create: items.map(i => ({
            order: i.order,
            description: i.description,
            unit: i.unit,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            discountPct: i.discountPct,
            totalItem: i.totalItem,
          }))
        }
      }
    })

    revalidatePath('/quotations')
    return { success: true, data: duplicated }
  } catch (error) {
    return { success: false, error: 'Error del servidor' }
  }
}

export async function changeQuotationStatusAction(id: string, newStatus: QuotationStatus) {
  try {
    const session = await getAuthSession()
    if (!session?.companyId) return { success: false, error: 'No autorizado' }

    const existing = await prisma.quotation.findUnique({ where: { id, companyId: session.companyId } })
    if (!existing) return { success: false, error: 'No encontrada' }
    if (existing.status === 'CONVERTED') return { success: false, error: 'No puedes cambiar estado de una cotización convertida.' }

    let validUntil = existing.validUntil

    // Si se vence manual y la fecha validUntil no ha pasado hoy, la forzaremos a ayer
    if (newStatus === 'EXPIRED') {
      const hoy = new Date()
      // si aún no expira realmente pero el usuario la fuerza
      if (existing.validUntil > hoy) {
        validUntil = new Date(hoy.getTime() - 24 * 60 * 60 * 1000)
      }
    }

    await prisma.quotation.update({
      where: { id },
      data: { status: newStatus, validUntil }
    })

    revalidatePath('/quotations')
    return { success: true }
  } catch (error) {
    return { success: false, error: 'Error del servidor' }
  }
}

export async function convertToTransactionAction(id: string) {
  try {
    const session = await getAuthSession()
    if (!session?.companyId || !session?.userId) return { success: false, error: 'No autorizado' }

    const quotation = await prisma.quotation.findUnique({ where: { id, companyId: session.companyId } })
    if (!quotation) return { success: false, error: 'Cotización no encontrada' }
    if (quotation.status === 'CONVERTED') return { success: false, error: 'Ya fue convertida.' }
    // No exigimos que sea APPROVED, el usuario podría hacerlo directamente, pero sugerimos aprobarla o se aprobará automáticamente al convertirla en la vista.

    // Necesitamos una category de Income genérica o la primera (por simpleza), 
    // pero para no fallar vamos a obtener la primera category INGRESSO que haya
    const incomeCategory = await prisma.transactionCategory.findFirst({
      where: { companyId: session.companyId, type: 'INCOME' }
    })

    if (!incomeCategory) {
      return { success: false, error: 'No existe una categoría de Ingreso. Crea una en la configuración de transacciones primero.' }
    }

    const monthYear = `${quotation.issueDate.getFullYear()}-${String(quotation.issueDate.getMonth() + 1).padStart(2, '0')}`

    const transaction = await prisma.$transaction(async (tx) => {
      const newTrx = await tx.transaction.create({
        data: {
          date: new Date(), // Fecha actual como fecha de la transacción (o podría ser issueDate)
          type: 'INCOME',
          categoryId: incomeCategory.id,
          description: `Cotización #${quotation.number} - ${quotation.clientName}`,
          amount: quotation.totalAmount, // Monto bruto
          netAmount: quotation.subtotalNeto,
          taxAmount: quotation.ivaAmount,
          documentType: 'INVOICE',
          paymentMethod: 'TRANSFER',
          status: 'PENDING',
          currency: 'CLP',
          clientId: quotation.clientId,
          clientSupplier: quotation.clientName,
          monthYear,
          companyId: session.companyId,
          createdById: session.userId,
        }
      })

      await tx.quotation.update({
        where: { id },
        data: {
          status: 'CONVERTED',
          convertedToTransactionId: newTrx.id
        }
      })

      return newTrx
    })

    revalidatePath('/quotations')
    revalidatePath('/transactions')
    return { success: true, transactionId: transaction.id }
  } catch (error) {
    console.error('Error al convertir:', error)
    return { success: false, error: 'Error del servidor al convertir' }
  }
}
