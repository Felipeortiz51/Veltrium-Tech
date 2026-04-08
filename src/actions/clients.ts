'use server'

import prisma from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { getAuthSession } from "@/lib/auth"

// ── Crear cliente ────────────────────────────────────────────────────────────

export async function createClientAction(data: {
  name: string
  rut?: string
  giro?: string
  phone?: string
  email?: string
  address?: string
  commune?: string
  city?: string
  isCompany?: boolean
  notes?: string
}) {
  try {
    const session = await getAuthSession()
    if (!data.name) throw new Error("Name is required")

    const client = await prisma.client.create({
      data: { ...data, companyId: session.companyId }
    })

    revalidatePath("/clients")
    return { success: true, client }
  } catch (error: any) {
    return { success: false, error: error.message }
  }
}

// ── Actualizar cliente ───────────────────────────────────────────────────────

export async function updateClientAction(id: string, data: {
  name?: string
  rut?: string
  giro?: string
  phone?: string
  email?: string
  address?: string
  commune?: string
  city?: string
  isCompany?: boolean
  notes?: string
}) {
  try {
    const session = await getAuthSession()

    const client = await prisma.client.update({
      where: { id, companyId: session.companyId },
      data,
    })

    revalidatePath("/clients")
    revalidatePath("/quotations")
    return { success: true, client }
  } catch (error: any) {
    return { success: false, error: error.message }
  }
}

// ── Contactos ────────────────────────────────────────────────────────────────

export async function createClientContactAction(data: {
  clientId: string
  name: string
  role?: string
  phone?: string
  email?: string
  site?: string
  isDefault?: boolean
}) {
  try {
    const session = await getAuthSession()

    // Verificar que el cliente pertenece a la empresa
    const client = await prisma.client.findUnique({
      where: { id: data.clientId, companyId: session.companyId }
    })
    if (!client) return { success: false, error: 'Cliente no encontrado.' }

    // Si es default, quitar default de los demás
    if (data.isDefault) {
      await prisma.clientContact.updateMany({
        where: { clientId: data.clientId },
        data: { isDefault: false }
      })
    }

    const contact = await prisma.clientContact.create({ data })

    revalidatePath("/clients")
    return { success: true, contact }
  } catch (error: any) {
    return { success: false, error: error.message }
  }
}

export async function updateClientContactAction(id: string, data: {
  name?: string
  role?: string
  phone?: string
  email?: string
  site?: string
  isDefault?: boolean
}) {
  try {
    const session = await getAuthSession()

    const contact = await prisma.clientContact.findUnique({
      where: { id },
      include: { client: true }
    })
    if (!contact || contact.client.companyId !== session.companyId) {
      return { success: false, error: 'No autorizado.' }
    }

    if (data.isDefault) {
      await prisma.clientContact.updateMany({
        where: { clientId: contact.clientId },
        data: { isDefault: false }
      })
    }

    const updated = await prisma.clientContact.update({ where: { id }, data })
    revalidatePath("/clients")
    return { success: true, contact: updated }
  } catch (error: any) {
    return { success: false, error: error.message }
  }
}

export async function deleteClientContactAction(id: string) {
  try {
    const session = await getAuthSession()

    const contact = await prisma.clientContact.findUnique({
      where: { id },
      include: { client: true }
    })
    if (!contact || contact.client.companyId !== session.companyId) {
      return { success: false, error: 'No autorizado.' }
    }

    await prisma.clientContact.delete({ where: { id } })
    revalidatePath("/clients")
    return { success: true }
  } catch (error: any) {
    return { success: false, error: error.message }
  }
}
