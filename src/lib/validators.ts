import { z } from 'zod'
import { TransactionType, DocumentType, PaymentMethod } from '@prisma/client'
import { isValidRut } from '@/lib/rut'

const rutSchema = z.string()
  .optional()
  .refine(
    (val) => !val || val.trim() === '' || isValidRut(val),
    { message: 'RUT inválido. Verifica el dígito verificador.' }
  )

// ====== TRANSACTIONS ======

export const transactionFormSchema = z.object({
  id: z.string().optional(),
  date: z.date({ message: "La fecha es requerida." }),
  type: z.nativeEnum(TransactionType),
  categoryId: z.string().min(1, "Debes seleccionar una categoría."),
  description: z.string().min(3, "La descripción debe tener al menos 3 caracteres."),
  amount: z.number({ message: "El monto debe ser numérico y mayor a cero." }).positive("El monto debe ser mayor a cero."),
  documentType: z.nativeEnum(DocumentType),
  paymentMethod: z.nativeEnum(PaymentMethod),
  status: z.enum(['PENDING', 'PAID']).default('PAID'),
  currency: z.enum(['CLP', 'USD', 'UF']).default('CLP'),
  originalAmount: z.number().optional(),
  exchangeRate: z.number().optional(),
  folio: z.string().optional(),
  projectId: z.string().optional(),
  clientSupplier: z.string().optional(),
  clientId: z.string().optional(),
  notes: z.string().optional(),
})

export type TransactionFormValues = z.infer<typeof transactionFormSchema>

// ====== VOID TRANSACTION ======

export const voidTransactionSchema = z.object({
  id: z.string().min(1, "ID de transacción requerido."),
  voidReason: z.string().min(5, "Debes proporcionar una razón detallada para anular."),
})

export type VoidTransactionValues = z.infer<typeof voidTransactionSchema>

// ====== PROJECTS ======

export const projectFormSchema = z.object({
  name: z.string().min(3, "El nombre del proyecto debe tener al menos 3 caracteres."),
  code: z.string().optional(),
  budget: z.coerce.number().optional(),
  clientId: z.string().optional().nullable(),
  startDate: z.date().optional().nullable(),
  endDate: z.date().optional().nullable(),
})

export type ProjectFormValues = z.infer<typeof projectFormSchema>

// ====== DEBTS ======

export const debtFormSchema = z.object({
  name: z.string().min(3, "El nombre debe tener al menos 3 caracteres."),
  initialBalance: z.number({ message: "El saldo inicial es requerido." }).int().positive("El saldo debe ser mayor a cero."),
  monthlyRate: z.number({ message: "La tasa mensual es requerida." }).min(0, "La tasa no puede ser negativa.").max(1, "La tasa debe ser un decimal (ej: 0.021 = 2.1%)."),
  basePayment: z.number({ message: "La cuota base es requerida." }).int().positive("La cuota debe ser mayor a cero."),
  totalPayments: z.number().int().positive().optional(),
  startDate: z.date({ message: "La fecha de inicio es requerida." }),
})

export type DebtFormValues = z.infer<typeof debtFormSchema>

// ====== DEBT PAYMENTS ======

export const debtPaymentFormSchema = z.object({
  debtId: z.string().min(1, "ID de deuda requerido."),
  month: z.string().min(7, "Mes requerido en formato YYYY-MM."),
  amountPaid: z.number({ message: "El monto pagado es requerido." }).int().positive("El monto debe ser mayor a cero."),
})

export type DebtPaymentFormValues = z.infer<typeof debtPaymentFormSchema>

// ====== QUOTATIONS ======

export const quotationItemSchema = z.object({
  id: z.string().optional(),
  order: z.number().int().positive(),
  description: z.string().min(2, "La descripción debe tener al menos 2 caracteres."),
  unit: z.string(),
  quantity: z.number().int().positive(),
  unitPrice: z.number().int().min(0),
  costPrice: z.number().int().min(0).default(0),
  discountPct: z.number().min(0).max(1).default(0),
})

export type QuotationItemFormValues = z.infer<typeof quotationItemSchema>

export const quotationFormSchema = z.object({
  id: z.string().optional(),
  number: z.string().optional(),
  projectId: z.string().optional().nullable(),
  projectName: z.string().optional().nullable(), // Para crear proyecto inline
  issueDate: z.date({ message: "La fecha es requerida." }),
  validUntil: z.date().optional(), // Will be computed in the backend/action
  clientId: z.string().min(1, "Debes seleccionar un cliente del CRM."),
  clientContactId: z.string().optional().nullable(),
  clientName: z.string().min(2, "Nombre del cliente es requerido."),
  clientRut: rutSchema.nullable(),
  clientContactName: z.string().optional().nullable(),
  clientEmail: z.string().optional().nullable(),
  clientPhone: z.string().optional().nullable(),
  clientAddress: z.string().optional().nullable(),
  equipmentName: z.string().optional().nullable(),
  serialNumber: z.string().optional().nullable(),
  comments: z.string().optional().nullable(),
  paymentTerms: z.string().min(1, "Condiciones de pago requeridas."),
  executionDays: z.coerce.number().int().optional().nullable(),
  warrantyDays: z.coerce.number().int().min(0).default(90),
  validityDays: z.coerce.number().int().min(1).default(15),
  excludes: z.string().optional().nullable(),
  bankDetails: z.string().optional().nullable(),
  items: z.array(quotationItemSchema).min(1, "Debe agregar al menos un ítem."),
})

export type QuotationFormValues = z.infer<typeof quotationFormSchema>
