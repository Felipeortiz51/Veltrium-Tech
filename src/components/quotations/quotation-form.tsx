'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useForm, useFieldArray } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, Trash2, Save, X } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'

import { quotationFormSchema, QuotationFormValues } from '@/lib/validators'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
import { toast } from 'sonner'
import { createQuotationAction, updateQuotationAction } from '@/actions/quotations'
import { Client, Quotation } from '@prisma/client'

const UNIT_OPTIONS = ['GL', 'UN', 'HH', 'M2', 'KG', 'MT']

interface QuotationFormProps {
  initialData?: any // Incluye items
  clients: Client[]
  isEdit?: boolean
}

const formatCLP = (val: number) => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(val)

export function QuotationForm({ initialData, clients, isEdit = false }: QuotationFormProps) {
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)

  const defaultValues: Partial<QuotationFormValues> = initialData ? {
    ...initialData,
    issueDate: new Date(initialData.issueDate),
    validUntil: initialData.validUntil ? new Date(initialData.validUntil) : undefined,
    items: initialData.items.map((i: any) => ({
      ...i,
      discountPct: i.discountPct || 0
    }))
  } : {
    number: '',
    clientId: '',
    clientName: '',
    clientRut: '',
    clientContact: '',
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
    items: [{ order: 1, description: '', unit: 'UN', quantity: 1, unitPrice: 0, discountPct: 0 }]
  }

  const form = useForm<QuotationFormValues>({
    resolver: zodResolver(quotationFormSchema) as any,
    defaultValues,
  })

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "items",
  })

  // Watch for real-time calculations
  const watchedItems = form.watch("items")
  
  // Calcular totales
  const subtotalNeto = watchedItems.reduce((acc, item) => {
    const raw = (item.quantity || 0) * (item.unitPrice || 0)
    const desc = raw * (item.discountPct || 0)
    return acc + Math.round(raw - desc)
  }, 0)
  
  const ivaAmount = Math.round(subtotalNeto * 0.19)
  const totalAmount = subtotalNeto + ivaAmount

  // Auto-completado de clientes
  const selectedClientId = form.watch("clientId")
  useEffect(() => {
    if (selectedClientId && selectedClientId !== 'manual') {
      const client = clients.find(c => c.id === selectedClientId)
      if (client) {
        form.setValue("clientName", client.name)
        form.setValue("clientRut", client.rut || '')
        form.setValue("clientContact", client.contactName || '')
        form.setValue("clientEmail", client.email || '')
        form.setValue("clientPhone", client.phone || '')
        form.setValue("clientAddress", client.address || '')
      }
    } else if (selectedClientId === 'manual') {
      // Limpiar solo si cambia a manual, pero para mayor UX no limpiamos, tal vez solo desvinculamos ID
      form.setValue("clientId", null)
    }
  }, [selectedClientId, clients, form])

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
        if ('fields' in res && res.fields) {
          console.error('Validation errors:', res.fields)
        }
      }
    } catch (error) {
      toast.error('Error de servidor')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8 pb-16">
        {/* ENCABEZADO DE ACCIONES */}
        <div className="flex items-center justify-between bg-white p-4 rounded-xl shadow-sm border border-slate-100 sticky top-0 z-10">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-[#1A324A]">
              {isEdit ? `Editar Cotización ${initialData?.number}` : 'Nueva Cotización'}
            </h2>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => router.back()}>
              <X className="w-4 h-4 mr-2" /> Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting} className="bg-[#1A324A] hover:bg-[#1A324A]/90">
              <Save className="w-4 h-4 mr-2" /> {isSubmitting ? 'Guardando...' : 'Guardar Cotización'}
            </Button>
          </div>
        </div>

        {/* 1. SECCIÓN: DATOS DE COTIZACIÓN Y CLIENTE */}
        <Card>
          <CardHeader>
            <CardTitle className="text-[#1A324A]">1. Datos Generales y del Cliente</CardTitle>
            <CardDescription>Información del documento y destinatario.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <FormField control={form.control} name="number" render={({ field }) => (
                <FormItem>
                  <FormLabel>N° de Cotización</FormLabel>
                  <FormControl>
                    <Input {...field} disabled placeholder="VT-YYYY-NNN (Automático)" value={field.value || ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="issueDate" render={({ field }) => (
                <FormItem>
                  <FormLabel>Fecha Emisión</FormLabel>
                  <FormControl>
                    <Input 
                      type="date" 
                      value={field.value ? format(field.value, 'yyyy-MM-dd') : ''} 
                      onChange={e => {
                        const val = e.target.value;
                        if (!val) return;
                        const [year, month, day] = val.split('-');
                        field.onChange(new Date(parseInt(year), parseInt(month) - 1, parseInt(day)));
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

            <div className="border-t pt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField control={form.control} name="clientId" render={({ field }) => (
                <FormItem className="md:col-span-2">
                  <FormLabel>Seleccionar Cliente del CRM (Autocompletar)</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value || ''}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleccione un cliente (opcional)" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="manual">-- Ingreso Manual (No autocompletar) --</SelectItem>
                      {clients.map(c => (
                        <SelectItem key={c.id} value={c.id}>{c.name} ({c.rut || 'Sin RUT'})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />

              <FormField control={form.control} name="clientName" render={({ field }) => (
                <FormItem>
                  <FormLabel>Empresa / Cliente *</FormLabel>
                  <FormControl><Input {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="clientRut" render={({ field }) => (
                <FormItem>
                  <FormLabel>RUT</FormLabel>
                  <FormControl><Input {...field} value={field.value || ''} placeholder="Ej: 12.345.678-9" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="clientContact" render={({ field }) => (
                <FormItem>
                  <FormLabel>Contacto Principal</FormLabel>
                  <FormControl><Input {...field} value={field.value || ''} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="clientEmail" render={({ field }) => (
                <FormItem>
                  <FormLabel>E-mail</FormLabel>
                  <FormControl><Input type="email" {...field} value={field.value || ''} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="clientPhone" render={({ field }) => (
                <FormItem>
                  <FormLabel>Teléfono</FormLabel>
                  <FormControl><Input {...field} value={field.value || ''} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="clientAddress" render={({ field }) => (
                <FormItem>
                  <FormLabel>Dirección</FormLabel>
                  <FormControl><Input {...field} value={field.value || ''} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>

            <div className="border-t pt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField control={form.control} name="equipmentName" render={({ field }) => (
                <FormItem>
                  <FormLabel>Para equipo / Modelo</FormLabel>
                  <FormControl><Input placeholder="Ej: Abatidor IRINOX Modelo ICY L" {...field} value={field.value || ''} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="serialNumber" render={({ field }) => (
                <FormItem>
                  <FormLabel>Número de Serie (N/S)</FormLabel>
                  <FormControl><Input {...field} value={field.value || ''} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>
          </CardContent>
        </Card>

        {/* 2. SECCIÓN: ÍTEMS */}
        <Card>
          <CardHeader>
            <CardTitle className="text-[#1A324A]">2. Detalle de Ítems / Servicios</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="p-3 text-left w-16">N°</th>
                    <th className="p-3 text-left">Descripción del Servicio / Ítem</th>
                    <th className="p-3 text-left w-24">Unidad</th>
                    <th className="p-3 text-right w-24">Cantidad</th>
                    <th className="p-3 text-right w-32">P. Unit. ($)</th>
                    <th className="p-3 text-right w-24">Dto. %</th>
                    <th className="p-3 text-right w-32">Total Ítem</th>
                    <th className="p-3 text-center w-12"></th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {fields.map((field, index) => {
                    const itemQty = form.watch(`items.${index}.quantity`) || 0
                    const itemUnitPx = form.watch(`items.${index}.unitPrice`) || 0
                    const itemDescP = form.watch(`items.${index}.discountPct`) || 0
                    const itemTotal = Math.round(itemQty * itemUnitPx * (1 - itemDescP))

                    return (
                      <tr key={field.id} className="hover:bg-slate-50">
                        <td className="p-2">
                          <Input 
                            type="number" 
                            className="w-12 h-8 text-center px-1" 
                            {...form.register(`items.${index}.order`, { valueAsNumber: true })} 
                            defaultValue={index + 1}
                          />
                        </td>
                        <td className="p-2">
                          <Input 
                            className="h-8" 
                            placeholder="Descripción" 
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
                          <Input 
                            type="number" 
                            className="h-8 text-right" 
                            {...form.register(`items.${index}.quantity`, { valueAsNumber: true })} 
                          />
                        </td>
                        <td className="p-2">
                          <Input 
                            type="number" 
                            className="h-8 text-right" 
                            {...form.register(`items.${index}.unitPrice`, { valueAsNumber: true })} 
                          />
                        </td>
                        <td className="p-2">
                          <Input 
                            type="number" 
                            step="0.01"
                            max="1"
                            min="0"
                            className="h-8 text-right" 
                            placeholder="0.10"
                            {...form.register(`items.${index}.discountPct`, { valueAsNumber: true })} 
                          />
                        </td>
                        <td className="p-2 text-right font-medium text-[#1A324A] bg-slate-50/50">
                          {formatCLP(itemTotal)}
                        </td>
                        <td className="p-2 text-center">
                          <Button 
                            type="button" 
                            variant="ghost" 
                            size="icon" 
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

            <Button 
              type="button" 
              variant="outline" 
              className="mt-2 text-[#AB8755] border-[#AB8755]/30 hover:bg-[#AB8755]/10" 
              onClick={() => append({ order: fields.length + 1, description: '', unit: 'UN', quantity: 1, unitPrice: 0, discountPct: 0 })}
            >
              <Plus className="h-4 w-4 mr-2" /> Agregar Ítem
            </Button>

            <div className="flex justify-end pt-6">
              <div className="w-64 space-y-3 p-4 bg-slate-50 rounded-xl border">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Subtotal Neto:</span>
                  <span className="font-semibold">{formatCLP(subtotalNeto)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">IVA (19%):</span>
                  <span className="font-semibold">{formatCLP(ivaAmount)}</span>
                </div>
                <div className="h-px bg-slate-200 my-2" />
                <div className="flex justify-between text-lg">
                  <span className="font-bold text-[#1A324A]">TOTAL (CLP):</span>
                  <span className="font-bold text-[#1A324A]">{formatCLP(totalAmount)}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 3. SECCIÓN: CONDICIONES */}
        <Card>
          <CardHeader>
            <CardTitle className="text-[#1A324A]">3. Condiciones Comerciales y Comentarios</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <FormField control={form.control} name="comments" render={({ field }) => (
              <FormItem>
                <FormLabel>Descripción general o Comentarios (Itálica debajo de sección Servicio)</FormLabel>
                <FormControl>
                  <Textarea placeholder="Servicio de mantención correctiva en..." {...field} value={field.value || ''} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField control={form.control} name="paymentTerms" render={({ field }) => (
                <FormItem>
                  <FormLabel>Forma de pago</FormLabel>
                  <FormControl><Input {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="executionDays" render={({ field }) => (
                <FormItem>
                  <FormLabel>Plazo ejecución (días hábiles)</FormLabel>
                  <FormControl><Input type="number" {...field} value={field.value || ''} onChange={e => field.onChange(parseInt(e.target.value))} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="warrantyDays" render={({ field }) => (
                <FormItem>
                  <FormLabel>Garantía (días)</FormLabel>
                  <FormControl><Input type="number" {...field} onChange={e => field.onChange(parseInt(e.target.value))} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="excludes" render={({ field }) => (
                <FormItem>
                  <FormLabel>No incluye (Exclusiones)</FormLabel>
                  <FormControl><Input {...field} value={field.value || ''} placeholder="Ej: Obras civiles" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="bankDetails" render={({ field }) => (
                <FormItem className="md:col-span-2">
                  <FormLabel>Datos Bancarios (En el recuadro inferior)</FormLabel>
                  <FormControl><Input {...field} value={field.value || ''} placeholder="Ej: Banco Estado, Cuenta Corriente N°1234567, RUT 78.393.364-0" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>
          </CardContent>
        </Card>
      </form>
    </Form>
  )
}
