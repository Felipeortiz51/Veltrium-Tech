'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useForm, useFieldArray } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, Trash2, Save, X, FolderOpen, UserRound } from 'lucide-react'
// UserRound used below for contact selector icon
import { format } from 'date-fns'

import { quotationFormSchema, QuotationFormValues } from '@/lib/validators'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import { createQuotationAction, updateQuotationAction } from '@/actions/quotations'
interface ClientContact { id: string; name: string; role: string | null; phone: string | null; email: string | null; site: string | null; isDefault: boolean }
interface ClientWithContacts { id: string; name: string; rut: string | null; giro: string | null; phone: string | null; email: string | null; address: string | null; commune: string | null; city: string | null; notes: string | null; isActive: boolean; companyId: string; createdAt: Date; updatedAt: Date; contacts: ClientContact[] }

const UNIT_OPTIONS = ['GL', 'UN', 'HH', 'M2', 'KG', 'MT']
const formatCLP = (val: number) => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(val)

interface Project { id: string; name: string; code?: string | null }

interface QuotationFormProps {
  initialData?: any
  clients: ClientWithContacts[]
  projects: Project[]
  isEdit?: boolean
}

export function QuotationForm({ initialData, clients, projects, isEdit = false }: QuotationFormProps) {
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showCostColumn, setShowCostColumn] = useState(false)

  const defaultValues: Partial<QuotationFormValues> = initialData ? {
    ...initialData,
    issueDate: new Date(initialData.issueDate),
    validUntil: initialData.validUntil ? new Date(initialData.validUntil) : undefined,
    items: initialData.items.map((i: any) => ({
      ...i,
      costPrice: i.costPrice || 0,
      discountPct: i.discountPct || 0,
    }))
  } : {
    number: '',
    projectId: '',
    projectName: '',
    clientId: '',
    clientContactId: '',
    clientName: '',
    clientRut: '',
    clientContactName: '',
    clientEmail: '',
    clientPhone: '',
    clientAddress: '',
    equipmentName: '',
    serialNumber: '',
    comments: '',
    excludes: '',
    bankDetails: '',
    issueDate: new Date(),
    validityDays: 15,
    warrantyDays: 90,
    paymentTerms: '50% anticipo · 50% contra entrega conforme',
    executionDays: 5,
    items: [{ order: 1, description: '', unit: 'UN', quantity: 1, unitPrice: 0, costPrice: 0, discountPct: 0 }]
  }

  const form = useForm<QuotationFormValues>({
    resolver: zodResolver(quotationFormSchema) as any,
    defaultValues,
  })

  const { fields, append, remove } = useFieldArray({ control: form.control, name: "items" })

  const watchedItems = form.watch("items")

  const subtotalNeto = watchedItems.reduce((acc, item) => {
    const raw = (item.quantity || 0) * (item.unitPrice || 0)
    return acc + Math.round(raw * (1 - (item.discountPct || 0)))
  }, 0)
  const ivaAmount = Math.round(subtotalNeto * 0.19)
  const totalAmount = subtotalNeto + ivaAmount
  const totalCost = watchedItems.reduce((acc, item) => acc + ((item.costPrice || 0) * (item.quantity || 0)), 0)
  const totalProfit = totalAmount - totalCost
  const profitPct = totalAmount > 0 ? (totalProfit / totalAmount) * 100 : 0

  // Auto-completado de cliente desde CRM
  const selectedClientId = form.watch("clientId")
  const selectedContactId = form.watch("clientContactId")

  useEffect(() => {
    if (!selectedClientId) return
    const client = clients.find(c => c.id === selectedClientId)
    if (client) {
      form.setValue("clientName", client.name)
      form.setValue("clientRut", client.rut || '')
      form.setValue("clientEmail", client.email || '')
      form.setValue("clientPhone", client.phone || '')
      form.setValue("clientAddress", client.address || '')
      form.setValue("clientContactId", '')
      form.setValue("clientContactName", '')
    }
  }, [selectedClientId, clients, form])

  useEffect(() => {
    if (!selectedClientId || !selectedContactId) return
    const client = clients.find(c => c.id === selectedClientId)
    const contact = client?.contacts.find(ct => ct.id === selectedContactId)
    if (contact) {
      form.setValue("clientContactName", contact.name)
      if (contact.phone) form.setValue("clientPhone", contact.phone)
      if (contact.email) form.setValue("clientEmail", contact.email)
    }
  }, [selectedContactId, selectedClientId, clients, form])

  const onSubmit = async (data: QuotationFormValues) => {
    setIsSubmitting(true)
    try {
      const res = isEdit
        ? await updateQuotationAction(initialData.id, data)
        : await createQuotationAction(data)

      if (res.success) {
        toast.success(isEdit ? 'Cotización actualizada' : 'Cotización creada exitosamente')
        router.push('/quotations')
      } else {
        toast.error(res.error || 'Error al guardar cotización')
        if ('fields' in res && res.fields) console.error('Validation errors:', res.fields)
      }
    } catch {
      toast.error('Error de servidor')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8 pb-16">

        {/* BARRA ACCCIONES */}
        <div className="flex items-center justify-between bg-white p-4 rounded-xl shadow-sm border border-slate-100 sticky top-0 z-10">
          <h2 className="text-xl font-bold tracking-tight text-[#1A324A]">
            {isEdit ? `Editar Cotización ${initialData?.number}` : 'Nueva Cotización'}
          </h2>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => router.back()}>
              <X className="w-4 h-4 mr-2" /> Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting} className="bg-[#1A324A] hover:bg-[#1A324A]/90">
              <Save className="w-4 h-4 mr-2" /> {isSubmitting ? 'Guardando...' : 'Guardar Cotización'}
            </Button>
          </div>
        </div>

        {/* 1. PROYECTO + DATOS GENERALES */}
        <Card>
          <CardHeader>
            <CardTitle className="text-[#1A324A]">1. Proyecto y Datos Generales</CardTitle>
            <CardDescription>Vincula esta cotización a un proyecto B2B existente o crea uno nuevo.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">

            {/* PROYECTO */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4 bg-slate-50 rounded-lg border border-slate-200">
              <FormField control={form.control} name="projectId" render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2">
                    <FolderOpen className="w-4 h-4 text-[#AB8755]" /> Proyecto B2B (Existente)
                  </FormLabel>
                  <Select onValueChange={(v) => { field.onChange(v ?? ''); form.setValue('projectName', '') }} value={field.value || ''}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleccionar proyecto existente (opcional)" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="none">— Sin proyecto —</SelectItem>
                      {projects.map(p => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.code ? `[${p.code}] ` : ''}{p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />

              <FormField control={form.control} name="projectName" render={({ field }) => (
                <FormItem>
                  <FormLabel>O crear nuevo proyecto inline</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Ej: Mantención Abatidor IRINOX Dabersi"
                      {...field}
                      value={field.value || ''}
                      onChange={(e) => {
                        field.onChange(e.target.value)
                        if (e.target.value) form.setValue('projectId', null)
                      }}
                    />
                  </FormControl>
                  <p className="text-xs text-slate-400">Se creará automáticamente al guardar</p>
                  <FormMessage />
                </FormItem>
              )} />
            </div>

            {/* FECHAS */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <FormField control={form.control} name="number" render={({ field }) => (
                <FormItem>
                  <FormLabel>N° de Cotización</FormLabel>
                  <FormControl>
                    <Input {...field} disabled placeholder="VT-YYYY-NNN (Automático)" value={field.value || ''} />
                  </FormControl>
                </FormItem>
              )} />
              <FormField control={form.control} name="issueDate" render={({ field }) => (
                <FormItem>
                  <FormLabel>Fecha Emisión</FormLabel>
                  <FormControl>
                    <Input type="date"
                      value={field.value ? format(field.value, 'yyyy-MM-dd') : ''}
                      onChange={e => {
                        if (!e.target.value) return
                        const [y, m, d] = e.target.value.split('-')
                        field.onChange(new Date(+y, +m - 1, +d))
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="validityDays" render={({ field }) => (
                <FormItem>
                  <FormLabel>Validez (días corridos)</FormLabel>
                  <FormControl>
                    <Input type="number" {...field} onChange={e => field.onChange(parseInt(e.target.value))} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>

            {/* CLIENTE */}
            <div className="border-t pt-6 space-y-4">
              {/* Selector de cliente — obligatorio */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField control={form.control} name="clientId" render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Cliente <span className="text-red-500">*</span> <span className="text-xs text-muted-foreground">(debe existir en el CRM)</span></FormLabel>
                    <Select onValueChange={(v) => field.onChange(v ?? '')} value={field.value || ''}>
                      <FormControl>
                        <SelectTrigger>
                          <span data-slot="select-value">
                            {field.value
                              ? (() => {
                                  const c = clients.find(c => c.id === field.value)
                                  return c ? `${c.name}${c.rut ? ` · ${c.rut}` : ''}` : 'Selecciona un cliente del CRM...'
                                })()
                              : 'Selecciona un cliente del CRM...'}
                          </span>
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {clients.map(c => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name} {c.rut ? `· ${c.rut}` : ''}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>

              {/* Selector de contacto — aparece al elegir cliente */}
              {selectedClientId && (() => {
                const client = clients.find(c => c.id === selectedClientId)
                if (!client) return null
                return (
                  <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg space-y-4">
                    <div className="flex items-center gap-2 text-sm font-medium text-blue-800">
                      <UserRound className="h-4 w-4" />
                      Contacto para esta cotización
                    </div>
                    {client.contacts.length > 0 ? (
                      <FormField control={form.control} name="clientContactId" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Seleccionar contacto</FormLabel>
                          <Select onValueChange={(v) => field.onChange(v ?? '')} value={field.value || ''}>
                            <FormControl>
                              <SelectTrigger className="bg-white">
                                <span data-slot="select-value">
                                  {field.value && field.value !== 'none'
                                    ? (() => {
                                        const ct = client.contacts.find(ct => ct.id === field.value)
                                        return ct ? `${ct.name}${ct.role ? ` · ${ct.role}` : ''}${ct.site ? ` (${ct.site})` : ''}` : 'Elige el contacto de esta operación...'
                                      })()
                                    : 'Elige el contacto de esta operación...'}
                                </span>
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="none">— Sin contacto específico —</SelectItem>
                              {client.contacts.map(ct => (
                                <SelectItem key={ct.id} value={ct.id}>
                                  {ct.name}{ct.role ? ` · ${ct.role}` : ''}{ct.site ? ` (${ct.site})` : ''}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )} />
                    ) : (
                      <p className="text-xs text-blue-600">Este cliente no tiene contactos registrados. Puedes agregar contactos desde el módulo CRM.</p>
                    )}
                    <FormField control={form.control} name="clientContactName" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nombre del contacto (en documento)</FormLabel>
                        <FormControl><Input {...field} value={field.value || ''} placeholder="Se llena automáticamente al elegir contacto" /></FormControl>
                      </FormItem>
                    )} />
                  </div>
                )
              })()}

              {/* Datos de comunicación — se auto-llenan */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField control={form.control} name="clientName" render={({ field }) => (
                  <FormItem><FormLabel>Razón Social</FormLabel><FormControl><Input {...field} readOnly className="bg-slate-50" /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="clientRut" render={({ field }) => (
                  <FormItem><FormLabel>RUT</FormLabel><FormControl><Input {...field} value={field.value || ''} readOnly className="bg-slate-50" /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="clientEmail" render={({ field }) => (
                  <FormItem><FormLabel>E-mail</FormLabel><FormControl><Input type="email" {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="clientPhone" render={({ field }) => (
                  <FormItem><FormLabel>Teléfono</FormLabel><FormControl><Input {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="clientAddress" render={({ field }) => (
                  <FormItem className="md:col-span-2"><FormLabel>Dirección</FormLabel><FormControl><Input {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>
                )} />
              </div>
            </div>

            <div className="border-t pt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField control={form.control} name="equipmentName" render={({ field }) => (
                <FormItem><FormLabel>Para equipo / Modelo</FormLabel><FormControl><Input placeholder="Ej: Abatidor IRINOX Modelo ICY L" {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="serialNumber" render={({ field }) => (
                <FormItem><FormLabel>Número de Serie (N/S)</FormLabel><FormControl><Input {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>
              )} />
            </div>
          </CardContent>
        </Card>

        {/* 2. ÍTEMS */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-[#1A324A]">2. Detalle de Ítems / Servicios</CardTitle>
              <button
                type="button"
                onClick={() => setShowCostColumn(!showCostColumn)}
                className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-colors ${showCostColumn ? 'bg-[#1A324A] text-white border-[#1A324A]' : 'bg-white text-slate-600 border-slate-300 hover:border-[#1A324A]'}`}
              >
                {showCostColumn ? '🔒 Ocultar costos internos' : '📊 Mostrar costos internos'}
              </button>
            </div>
            {showCostColumn && (
              <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded px-3 py-1.5 mt-2">
                Los costos internos son confidenciales — no aparecen en el PDF ni en el documento del cliente.
              </p>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="p-3 text-left w-16">N°</th>
                    <th className="p-3 text-left">Descripción</th>
                    <th className="p-3 text-left w-24">Unidad</th>
                    <th className="p-3 text-right w-20">Cantidad</th>
                    <th className="p-3 text-right w-32">P. Venta ($)</th>
                    {showCostColumn && <th className="p-3 text-right w-32 text-amber-700 bg-amber-50">Costo Unit. ($)</th>}
                    <th className="p-3 text-right w-24">Dto. %</th>
                    <th className="p-3 text-right w-32">Total Ítem</th>
                    {showCostColumn && <th className="p-3 text-right w-28 text-amber-700 bg-amber-50">Margen</th>}
                    <th className="p-3 text-center w-12"></th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {fields.map((field, index) => {
                    const qty = form.watch(`items.${index}.quantity`) || 0
                    const unitPrice = form.watch(`items.${index}.unitPrice`) || 0
                    const costPrice = form.watch(`items.${index}.costPrice`) || 0
                    const discountPct = form.watch(`items.${index}.discountPct`) || 0
                    const itemTotal = Math.round(qty * unitPrice * (1 - discountPct))
                    const itemCost = costPrice * qty
                    const itemMargin = itemTotal - itemCost
                    const itemMarginPct = itemTotal > 0 ? (itemMargin / itemTotal) * 100 : 0

                    return (
                      <tr key={field.id} className="hover:bg-slate-50">
                        <td className="p-2">
                          <Input type="number" className="w-12 h-8 text-center px-1"
                            {...form.register(`items.${index}.order`, { valueAsNumber: true })}
                            defaultValue={index + 1}
                          />
                        </td>
                        <td className="p-2">
                          <Input className="h-8" placeholder="Descripción"
                            {...form.register(`items.${index}.description`)}
                          />
                        </td>
                        <td className="p-2">
                          <Select
                            onValueChange={(val) => form.setValue(`items.${index}.unit`, val ?? 'UN')}
                            defaultValue={field.unit || 'UN'}
                          >
                            <FormControl>
                              <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {UNIT_OPTIONS.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="p-2">
                          <Input type="number" className="h-8 text-right"
                            {...form.register(`items.${index}.quantity`, { valueAsNumber: true })}
                          />
                        </td>
                        <td className="p-2">
                          <Input type="number" className="h-8 text-right"
                            {...form.register(`items.${index}.unitPrice`, { valueAsNumber: true })}
                          />
                        </td>
                        {showCostColumn && (
                          <td className="p-2 bg-amber-50/50">
                            <Input type="number" className="h-8 text-right border-amber-200 focus:border-amber-400"
                              placeholder="0"
                              {...form.register(`items.${index}.costPrice`, { valueAsNumber: true })}
                            />
                          </td>
                        )}
                        <td className="p-2">
                          <Input type="number" step="0.01" max="1" min="0" className="h-8 text-right"
                            placeholder="0.10"
                            {...form.register(`items.${index}.discountPct`, { valueAsNumber: true })}
                          />
                        </td>
                        <td className="p-2 text-right font-medium text-[#1A324A] bg-slate-50/50">
                          {formatCLP(itemTotal)}
                        </td>
                        {showCostColumn && (
                          <td className="p-2 text-right bg-amber-50/50">
                            <span className={`text-xs font-semibold ${itemMargin >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                              {formatCLP(itemMargin)}
                              <span className="block text-[10px] font-normal opacity-70">{itemMarginPct.toFixed(0)}%</span>
                            </span>
                          </td>
                        )}
                        <td className="p-2 text-center">
                          <Button type="button" variant="ghost" size="icon"
                            className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50"
                            onClick={() => remove(index)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <Button type="button" variant="outline"
              className="mt-2 text-[#AB8755] border-[#AB8755]/30 hover:bg-[#AB8755]/10"
              onClick={() => append({ order: fields.length + 1, description: '', unit: 'UN', quantity: 1, unitPrice: 0, costPrice: 0, discountPct: 0 })}
            >
              <Plus className="h-4 w-4 mr-2" /> Agregar Ítem
            </Button>

            {/* TOTALES */}
            <div className="flex justify-end pt-6 gap-4 flex-wrap">
              {showCostColumn && (
                <div className="w-64 space-y-2 p-4 bg-amber-50 rounded-xl border border-amber-200">
                  <p className="text-xs font-bold text-amber-700 uppercase tracking-wide">Resumen Interno</p>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-600">Costo total:</span>
                    <span className="font-semibold text-slate-700">{formatCLP(totalCost)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-600">Utilidad bruta:</span>
                    <span className={`font-bold ${totalProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>{formatCLP(totalProfit)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-600">Margen:</span>
                    <Badge variant="outline" className={totalProfit >= 0 ? 'border-green-500 text-green-700' : 'border-red-500 text-red-700'}>
                      {profitPct.toFixed(1)}%
                    </Badge>
                  </div>
                </div>
              )}
              <div className="w-64 space-y-3 p-4 bg-slate-50 rounded-xl border">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Subtotal Neto:</span>
                  <span className="font-semibold">{formatCLP(subtotalNeto)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">IVA (19%):</span>
                  <span className="font-semibold">{formatCLP(ivaAmount)}</span>
                </div>
                <div className="h-px bg-slate-200" />
                <div className="flex justify-between text-lg">
                  <span className="font-bold text-[#1A324A]">TOTAL (CLP):</span>
                  <span className="font-bold text-[#1A324A]">{formatCLP(totalAmount)}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 3. CONDICIONES */}
        <Card>
          <CardHeader>
            <CardTitle className="text-[#1A324A]">3. Condiciones Comerciales y Comentarios</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <FormField control={form.control} name="comments" render={({ field }) => (
              <FormItem>
                <FormLabel>Descripción general o Comentarios</FormLabel>
                <FormControl>
                  <Textarea placeholder="Servicio de mantención correctiva en..." {...field} value={field.value || ''} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField control={form.control} name="paymentTerms" render={({ field }) => (
                <FormItem><FormLabel>Forma de pago</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="executionDays" render={({ field }) => (
                <FormItem><FormLabel>Plazo ejecución (días hábiles)</FormLabel><FormControl><Input type="number" {...field} value={field.value || ''} onChange={e => field.onChange(parseInt(e.target.value))} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="warrantyDays" render={({ field }) => (
                <FormItem><FormLabel>Garantía (días)</FormLabel><FormControl><Input type="number" {...field} onChange={e => field.onChange(parseInt(e.target.value))} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="excludes" render={({ field }) => (
                <FormItem><FormLabel>No incluye (Exclusiones)</FormLabel><FormControl><Input {...field} value={field.value || ''} placeholder="Ej: Obras civiles" /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="bankDetails" render={({ field }) => (
                <FormItem className="md:col-span-2"><FormLabel>Datos Bancarios</FormLabel><FormControl><Input {...field} value={field.value || ''} placeholder="Ej: Banco Estado, Cuenta Corriente N°1234567, RUT 78.393.364-0" /></FormControl><FormMessage /></FormItem>
              )} />
            </div>
          </CardContent>
        </Card>
      </form>
    </Form>
  )
}
