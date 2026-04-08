'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { format } from 'date-fns'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { quickExpenseAction } from '@/actions/projects'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'

const schema = z.object({
  description: z.string().min(3, 'Mínimo 3 caracteres'),
  amount: z.coerce.number().positive('Debe ser mayor a 0'),
  date: z.string().min(1, 'Fecha requerida'),
  categoryId: z.string().min(1, 'Selecciona una categoría'),
  notes: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

interface Category { id: string; name: string }

export function QuickExpenseForm({
  projectId,
  projectName,
  categories,
  onSuccess,
}: {
  projectId: string
  projectName: string
  categories: Category[]
  onSuccess: () => void
}) {
  const [isSubmitting, setIsSubmitting] = useState(false)

  const form = useForm<FormValues>({
    resolver: zodResolver(schema) as any,
    defaultValues: {
      description: '',
      amount: '' as any,
      date: format(new Date(), 'yyyy-MM-dd'),
      categoryId: '',
      notes: '',
    },
  })

  async function onSubmit(data: FormValues) {
    setIsSubmitting(true)
    const res = await quickExpenseAction({ ...data, projectId })
    setIsSubmitting(false)
    if (res.success) {
      toast.success('Gasto registrado correctamente.')
      onSuccess()
    } else {
      toast.error(res.error || 'Error al registrar el gasto.')
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">

        <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-sm text-amber-800">
          Proyecto: <span className="font-semibold">{projectName}</span>
        </div>

        <FormField control={form.control} name="description" render={({ field }) => (
          <FormItem>
            <FormLabel>Descripción del gasto *</FormLabel>
            <FormControl>
              <Input placeholder="Ej: Traslado en camioneta, herramientas consumibles..." {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )} />

        <div className="grid grid-cols-2 gap-4">
          <FormField control={form.control} name="amount" render={({ field }) => (
            <FormItem>
              <FormLabel>Monto bruto (c/IVA) *</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  placeholder="Ej: 50000"
                  {...field}
                  onChange={e => field.onChange(e.target.value === '' ? undefined : Number(e.target.value))}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )} />

          <FormField control={form.control} name="date" render={({ field }) => (
            <FormItem>
              <FormLabel>Fecha *</FormLabel>
              <FormControl>
                <Input type="date" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )} />
        </div>

        <FormField control={form.control} name="categoryId" render={({ field }) => (
          <FormItem>
            <FormLabel>Categoría *</FormLabel>
            <Select onValueChange={v => field.onChange(v ?? '')} value={field.value}>
              <FormControl>
                <SelectTrigger>
                  <span data-slot="select-value">
                    {field.value
                      ? (categories.find(c => c.id === field.value)?.name ?? 'Selecciona una categoría...')
                      : 'Selecciona una categoría...'}
                  </span>
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {categories.map(c => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )} />

        <FormField control={form.control} name="notes" render={({ field }) => (
          <FormItem>
            <FormLabel>Notas (opcional)</FormLabel>
            <FormControl>
              <Input placeholder="Ej: Factura N°123, pagado en efectivo..." {...field} />
            </FormControl>
          </FormItem>
        )} />

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onSuccess}>Cancelar</Button>
          <Button type="submit" disabled={isSubmitting} className="bg-[#1A324A] hover:bg-[#1A324A]/90 text-white">
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Registrar Gasto
          </Button>
        </div>
      </form>
    </Form>
  )
}
