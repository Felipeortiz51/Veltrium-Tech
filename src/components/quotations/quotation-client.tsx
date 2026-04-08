'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import { Plus, Search, Eye, Edit, Copy, FileText, Trash2, ArrowRightCircle, Receipt, Loader2 } from 'lucide-react'
import { format } from 'date-fns'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from '@/components/ui/dropdown-menu'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { toast } from 'sonner'

import { changeQuotationStatusAction, deleteQuotationAction, duplicateQuotationAction, convertToTransactionAction, emitDteAction } from '@/actions/quotations'
import { QuotationStatus, Quotation } from '@prisma/client'

const formatCLP = (val: number) => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(val)

const STATUS_COLORS: Record<QuotationStatus, string> = {
  DRAFT: 'bg-slate-200 text-slate-800 hover:bg-slate-300',
  SENT: 'bg-blue-100 text-blue-800 hover:bg-blue-200',
  APPROVED: 'bg-green-100 text-green-800 hover:bg-green-200',
  REJECTED: 'bg-red-100 text-red-800 hover:bg-red-200',
  EXPIRED: 'bg-amber-100 text-amber-800 hover:bg-amber-200',
  CONVERTED: 'bg-purple-100 text-purple-800 hover:bg-purple-200',
}

const STATUS_LABELS: Record<QuotationStatus, string> = {
  DRAFT: 'Borrador',
  SENT: 'Enviada',
  APPROVED: 'Aprobada',
  REJECTED: 'Rechazada',
  EXPIRED: 'Vencida',
  CONVERTED: 'Convertida'
}

interface QuotationClientProps {
  initialQuotations: Quotation[]
  stats: {
    totalCount: number
    totalAmount: number
    approvalRate: number
  }
}

export function QuotationClient({ initialQuotations, stats }: QuotationClientProps) {
  const [quotations] = useState<Quotation[]>(initialQuotations)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('todos')
  const [monthFilter, setMonthFilter] = useState<string>('todos')

  // DTE dialog state
  const [dteDialog, setDteDialog] = useState<{ open: boolean; quotationId: string; quotationNumber: string; clientRut: string | null } | null>(null)
  const [dteType, setDteType] = useState<33 | 34>(33)
  const [dteSubmitting, setDteSubmitting] = useState(false)

  const uniqueMonths = useMemo(() => {
    const months = new Set<string>()
    quotations.forEach(q => {
      const ms = format(new Date(q.issueDate), 'yyyy-MM')
      months.add(ms)
    })
    return Array.from(months).sort().reverse()
  }, [quotations])

  const filteredQuotations = quotations.filter((q) => {
    const matchesSearch = q.number.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          q.clientName.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus = statusFilter === 'todos' || q.status === statusFilter
    
    const qMonth = format(new Date(q.issueDate), 'yyyy-MM')
    const matchesMonth = monthFilter === 'todos' || qMonth === monthFilter

    return matchesSearch && matchesStatus && matchesMonth
  })

  // Acciones
  const handleDelete = async (id: string) => {
    if (!confirm('¿Estás seguro de eliminar esta cotización en borrador?')) return
    const res = await deleteQuotationAction(id)
    if (res.success) {
      toast.success('Cotización eliminada')
    } else {
      toast.error(res.error)
    }
  }

  const handleDuplicate = async (id: string) => {
    toast.loading('Duplicando...', { id: 'dup' })
    const res = await duplicateQuotationAction(id)
    if (res.success) {
      toast.success('Cotización duplicada con nuevo folio', { id: 'dup' })
    } else {
      toast.error(res.error, { id: 'dup' })
    }
  }

  const handleChangeStatus = async (id: string, newStatus: QuotationStatus) => {
    const res = await changeQuotationStatusAction(id, newStatus)
    if (res.success) {
      toast.success(`Estado actualizado a ${STATUS_LABELS[newStatus]}`)
    } else {
      toast.error(res.error)
    }
  }

  const handleConvert = async (id: string) => {
    if (!confirm('¿Convertir esta cotización en Transacción (Factura por Cobrar)?')) return
    toast.loading('Convirtiendo...', { id: 'conv' })
    const res = await convertToTransactionAction(id)
    if (res.success) {
      toast.success('Cotización convertida a Transacción', { id: 'conv' })
    } else {
      toast.error(res.error, { id: 'conv' })
    }
  }

  const handleEmitDte = async () => {
    if (!dteDialog) return
    setDteSubmitting(true)
    toast.loading('Emitiendo DTE...', { id: 'dte' })
    const res = await emitDteAction(dteDialog.quotationId, dteType)
    setDteSubmitting(false)
    if (res.success) {
      toast.success(`DTE emitido — Folio SII: ${res.folio}`, { id: 'dte' })
      setDteDialog(null)
    } else {
      toast.error(res.error || 'Error al emitir DTE', { id: 'dte' })
    }
  }

  return (
    <div className="space-y-6">
      {/* HEADER & KPIs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-primary">Cotizaciones</h2>
          <p className="text-muted-foreground">Gestión de cotizaciones y propuestas comerciales.</p>
        </div>
        <Link href="/quotations/new">
          <Button className="bg-[#1A324A] hover:bg-[#1A324A]/90 text-white gap-2">
            <Plus className="w-4 h-4" />
            Nueva Cotización
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="border-[#AB8755]/20 shadow-sm">
          <CardContent className="p-6">
            <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Monto Total Cotizado</p>
            <h3 className="text-2xl font-bold text-[#1A324A] mt-2">{formatCLP(stats.totalAmount)}</h3>
          </CardContent>
        </Card>
        <Card className="border-[#AB8755]/20 shadow-sm">
          <CardContent className="p-6">
            <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Cotizaciones del Mes</p>
            <h3 className="text-2xl font-bold text-[#1A324A] mt-2">{stats.totalCount}</h3>
          </CardContent>
        </Card>
        <Card className="border-[#AB8755]/20 shadow-sm">
          <CardContent className="p-6">
            <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Tasa de Aprobación</p>
            <h3 className="text-2xl font-bold text-[#1A324A] mt-2">{stats.approvalRate}%</h3>
          </CardContent>
        </Card>
      </div>

      {/* FILTERS */}
      <div className="flex flex-col md:flex-row gap-4 bg-white p-4 rounded-xl shadow-sm border border-slate-100">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Buscar por N° o Cliente..." 
            className="pl-9"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="w-full md:w-48">
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v ?? '')}>
            <SelectTrigger>
              <SelectValue placeholder="Estado" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos los Estados</SelectItem>
              {Object.keys(STATUS_LABELS).map(key => (
                <SelectItem key={key} value={key}>{STATUS_LABELS[key as QuotationStatus]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="w-full md:w-48">
          <Select value={monthFilter} onValueChange={(v) => setMonthFilter(v ?? '')}>
            <SelectTrigger>
              <SelectValue placeholder="Mes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos los Meses</SelectItem>
              {uniqueMonths.map(m => (
                <SelectItem key={m} value={m}>{m}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* TABLE */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#1A324A] text-white text-xs uppercase">
              <tr>
                <th className="px-6 py-4 font-semibold">N° Cotización</th>
                <th className="px-6 py-4 font-semibold">Cliente</th>
                <th className="px-6 py-4 font-semibold">Equipo</th>
                <th className="px-6 py-4 font-semibold">Monto Total</th>
                <th className="px-6 py-4 font-semibold">Estado</th>
                <th className="px-6 py-4 font-semibold">Fecha</th>
                <th className="px-6 py-4 font-semibold">Vencimiento</th>
                <th className="px-6 py-4 text-right font-semibold">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredQuotations.map((q) => {
                const today = new Date()
                const validUntil = new Date(q.validUntil)
                const daysDiff = Math.ceil((validUntil.getTime() - today.getTime()) / (1000 * 3600 * 24))
                const isOverdue = daysDiff < 0 && q.status !== 'APPROVED' && q.status !== 'CONVERTED'

                return (
                  <tr key={q.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4 font-medium text-slate-900">{q.number}</td>
                    <td className="px-6 py-4">
                      <div className="font-medium text-slate-800">{q.clientName}</div>
                      <div className="text-xs text-slate-500">{q.clientRut}</div>
                    </td>
                    <td className="px-6 py-4 text-slate-600 truncate max-w-[150px]">
                      {q.equipmentName || '-'}
                    </td>
                    <td className="px-6 py-4 font-semibold text-[#1A324A] whitespace-nowrap">
                      {formatCLP(q.totalAmount)}
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant="secondary" className={`whitespace-nowrap ${STATUS_COLORS[q.status] || ''}`}>
                        {STATUS_LABELS[q.status] || q.status}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-slate-600 whitespace-nowrap">
                      {format(new Date(q.issueDate), 'dd/MM/yyyy')}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {q.status === 'CONVERTED' || q.status === 'APPROVED' ? (
                        <span className="text-slate-400 text-xs">-</span>
                      ) : isOverdue ? (
                        <span className="text-red-600 text-xs font-semibold">Vencida</span>
                      ) : (
                        <span className="text-slate-600 text-xs">{daysDiff} días</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger className="inline-flex items-center justify-center rounded-md h-8 w-8 hover:bg-accent hover:text-accent-foreground cursor-pointer">
                          <span className="sr-only">Abrir menú</span>
                          <div className="h-4 w-4 flex flex-col justify-between items-center py-[2px] opacity-70">
                            <div className="w-1 h-1 bg-current rounded-full" />
                            <div className="w-1 h-1 bg-current rounded-full" />
                            <div className="w-1 h-1 bg-current rounded-full" />
                          </div>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuGroup>
                            <DropdownMenuLabel>Acciones</DropdownMenuLabel>
                          </DropdownMenuGroup>
                          <Link href={`/quotations/${q.id}`}>
                            <DropdownMenuItem className="cursor-pointer">
                              <Eye className="mr-2 h-4 w-4" /> Ver / PDF
                            </DropdownMenuItem>
                          </Link>
                          {q.status !== 'CONVERTED' && (
                            <Link href={`/quotations/${q.id}/edit`}>
                              <DropdownMenuItem className="cursor-pointer">
                                <Edit className="mr-2 h-4 w-4" /> Editar
                              </DropdownMenuItem>
                            </Link>
                          )}
                          <DropdownMenuItem onClick={() => handleDuplicate(q.id)} className="cursor-pointer">
                            <Copy className="mr-2 h-4 w-4" /> Duplicar
                          </DropdownMenuItem>

                          <DropdownMenuSeparator />
                          
                          {q.status !== 'CONVERTED' && (
                            <DropdownMenuSub>
                              <DropdownMenuSubTrigger>
                                <ArrowRightCircle className="mr-2 h-4 w-4" /> Cambiar Estado
                              </DropdownMenuSubTrigger>
                              <DropdownMenuSubContent>
                                {Object.keys(STATUS_LABELS).map(key => {
                                  if (key === 'CONVERTED') return null // Converted goes through action
                                  return (
                                    <DropdownMenuItem key={key} onClick={() => handleChangeStatus(q.id, key as QuotationStatus)}>
                                      {STATUS_LABELS[key as QuotationStatus]}
                                    </DropdownMenuItem>
                                  )
                                })}
                              </DropdownMenuSubContent>
                            </DropdownMenuSub>
                          )}

                          {q.status === 'APPROVED' && (
                            <DropdownMenuItem className="cursor-pointer text-purple-600 focus:text-purple-700" onClick={() => handleConvert(q.id)}>
                              <FileText className="mr-2 h-4 w-4" /> Convertir a Factura
                            </DropdownMenuItem>
                          )}

                          {(q.status === 'APPROVED' || q.status === 'CONVERTED') && !q.siiFolio && (
                            <DropdownMenuItem
                              className="cursor-pointer text-emerald-700 focus:text-emerald-800 focus:bg-emerald-50"
                              onClick={() => {
                                setDteType(33)
                                setDteDialog({ open: true, quotationId: q.id, quotationNumber: q.number, clientRut: q.clientRut ?? null })
                              }}
                            >
                              <Receipt className="mr-2 h-4 w-4" /> Emitir DTE (SII)
                            </DropdownMenuItem>
                          )}
                          {q.siiFolio && (
                            <DropdownMenuItem
                              className="cursor-pointer text-emerald-700 focus:bg-emerald-50"
                              onClick={() => q.siiPdfUrl && window.open(q.siiPdfUrl, '_blank')}
                            >
                              <Receipt className="mr-2 h-4 w-4" /> DTE Folio {q.siiFolio}
                            </DropdownMenuItem>
                          )}

                          {q.status === 'DRAFT' && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem className="cursor-pointer text-red-600 focus:text-red-700 focus:bg-red-50" onClick={() => handleDelete(q.id)}>
                                <Trash2 className="mr-2 h-4 w-4" /> Eliminar
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                )
              })}
              {filteredQuotations.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-slate-500">
                    No se encontraron cotizaciones con los filtros actuales.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* DTE Dialog */}
      <Dialog open={!!dteDialog?.open} onOpenChange={(open) => !open && setDteDialog(null)}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Emitir DTE — SII Chile</DialogTitle>
            <DialogDescription>
              Cotización <span className="font-semibold">{dteDialog?.quotationNumber}</span>.
              {!dteDialog?.clientRut && (
                <span className="block mt-2 text-amber-600 font-medium">
                  El cliente no tiene RUT. Actualiza el cliente en CRM antes de emitir.
                </span>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="py-4 space-y-4">
            <div>
              <p className="text-sm font-medium mb-2">Tipo de Documento</p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setDteType(33)}
                  className={`rounded-lg border-2 p-3 text-left transition-colors ${dteType === 33 ? 'border-[#1A324A] bg-[#1A324A]/5' : 'border-border hover:border-[#1A324A]/40'}`}
                >
                  <p className="font-semibold text-sm">Factura Afecta</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Tipo 33 — con IVA</p>
                </button>
                <button
                  type="button"
                  onClick={() => setDteType(34)}
                  className={`rounded-lg border-2 p-3 text-left transition-colors ${dteType === 34 ? 'border-[#1A324A] bg-[#1A324A]/5' : 'border-border hover:border-[#1A324A]/40'}`}
                >
                  <p className="font-semibold text-sm">Factura Exenta</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Tipo 34 — sin IVA</p>
                </button>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDteDialog(null)} disabled={dteSubmitting}>
              Cancelar
            </Button>
            <Button
              onClick={handleEmitDte}
              disabled={dteSubmitting || !dteDialog?.clientRut}
              className="bg-[#1A324A] hover:bg-[#1A324A]/90 text-white"
            >
              {dteSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Receipt className="mr-2 h-4 w-4" />}
              Emitir DTE
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
