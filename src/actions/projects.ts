'use server'

import { revalidatePath } from 'next/cache'
import prisma from '@/lib/prisma'
import { getAuthSession } from '@/lib/auth'

export async function createProjectAction(data: { name: string; code?: string; budget?: number }) {
  try {
    const session = await getAuthSession()

    const project = await prisma.project.create({
      data: {
        name: data.name,
        code: data.code,
        budget: data.budget,
        companyId: session.companyId,
      }
    })

    revalidatePath('/projects')
    revalidatePath('/transactions')

    return { success: true, project }
  } catch (error) {
    console.error("Error al crear proyecto:", error)
    return { success: false, error: "Ocurrió un error inesperado al guardar el centro de costo." }
  }
}

export async function quickExpenseAction(data: {
  projectId: string
  description: string
  amount: number
  date: string            // "YYYY-MM-DD"
  categoryId: string
  notes?: string
}) {
  try {
    const session = await getAuthSession()

    const project = await prisma.project.findUnique({
      where: { id: data.projectId, companyId: session.companyId }
    })
    if (!project) return { success: false, error: 'Proyecto no encontrado.' }

    const grossAmount = Math.round(data.amount)
    const netAmount = Math.round(grossAmount / 1.19)
    const taxAmount = grossAmount - netAmount
    const date = new Date(data.date)
    const monthYear = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

    await prisma.transaction.create({
      data: {
        date,
        type: 'EXPENSE',
        categoryId: data.categoryId,
        description: data.description,
        amount: grossAmount,
        netAmount,
        taxAmount,
        documentType: 'NO_DOCUMENT',
        paymentMethod: 'TRANSFER',
        status: 'PAID',
        currency: 'CLP',
        projectId: data.projectId,
        notes: data.notes || null,
        monthYear,
        companyId: session.companyId,
        createdById: session.userId!,
      }
    })

    revalidatePath('/projects')
    revalidatePath('/transactions')
    return { success: true }
  } catch (error: any) {
    console.error('quickExpenseAction error:', error)
    return { success: false, error: error.message || 'Error al registrar el gasto.' }
  }
}
