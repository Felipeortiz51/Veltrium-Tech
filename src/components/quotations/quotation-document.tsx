'use client'

import { useRef, useState, useEffect } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { Download, Edit, Copy, CheckCircle, ArrowLeft } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { changeQuotationStatusAction, duplicateQuotationAction, convertToTransactionAction } from '@/actions/quotations'
import { toast } from 'sonner'
import Link from 'next/link'

import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

const formatCLP = (val: number) => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(val)

function loadImageAsBase64(src: string, removeWhiteBg = false): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, 0, 0)

      if (removeWhiteBg) {
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const data = imageData.data
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i], g = data[i + 1], b = data[i + 2]
          // Solo quitar pixeles muy cercanos a blanco puro para preservar el texto del logo
          if (r > 240 && g > 240 && b > 240) {
            data[i + 3] = 0
          }
        }
        ctx.putImageData(imageData, 0, 0)
      }

      resolve(canvas.toDataURL('image/png'))
    }
    img.onerror = reject
    img.src = src
  })
}

export function QuotationDocument({ quotation }: { quotation: any }) {
  const router = useRouter()
  const printRef = useRef<HTMLDivElement>(null)
  const [transparentLogo, setTransparentLogo] = useState<string | null>(null)

  useEffect(() => {
    loadImageAsBase64('/Veltrium.png', true).then(setTransparentLogo).catch(() => {})
  }, [])

  const handleDownloadPDF = async () => {
    const doc = new jsPDF('p', 'pt', 'letter')
    toast.info('Generando PDF...')

    // Cargar logo como base64 (sin fondo blanco)
    let logoBase64: string | null = null
    try {
      logoBase64 = await loadImageAsBase64('/Veltrium.png', true)
    } catch {
      // Si falla, se usa texto como fallback
    }

    // Top Bar (Left Veltrium logo block)
    doc.setFillColor(26, 50, 74) // #1A324A Navy
    doc.rect(40, 40, 160, 50, 'F')

    if (logoBase64) {
      doc.addImage(logoBase64, 'PNG', 62, 42, 116, 46)
    } else {
      // Fallback: texto
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(212, 168, 75)
      doc.setFontSize(16)
      doc.text('VELTRIUM', 120, 60, { align: 'center' })
      doc.setFontSize(9)
      doc.setTextColor(255, 255, 255)
      doc.text('GROUP', 120, 72, { align: 'center' })
    }

    // Top Bar Right
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(26, 50, 74)
    doc.setFontSize(18)
    doc.text('COTIZACIÓN DE SERVICIOS', 220, 60)
    doc.setFontSize(9)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(100, 100, 100)
    doc.text('Servicios Técnicos Industriales · Automatización · Refrigeración · Instrumentación', 220, 72)
    
    // Separator line
    doc.setDrawColor(26, 50, 74)
    doc.setLineWidth(1.5)
    doc.line(40, 92, 570, 92)

    // DATOS DE LA COTIZACIÓN / EMITIDO POR
    doc.setFontSize(8)
    doc.setTextColor(100, 100, 100)
    doc.text('DATOS DE LA COTIZACIÓN', 40, 105)
    doc.text('EMITIDO POR', 300, 105)

    doc.setFont('helvetica', 'bold')
    doc.setTextColor(100, 100, 100)
    doc.text('N° Cotización:', 40, 118)
    doc.text('Fecha:', 40, 130)
    doc.text('Validez:', 40, 142)

    doc.text('Empresa:', 300, 118)
    doc.text('RUT:', 300, 130)
    doc.text('Ciudad:', 300, 142)
    doc.text('Tipo:', 300, 154)

    doc.setTextColor(26, 50, 74) // Navy
    doc.text(quotation.number, 110, 118)
    doc.text(format(new Date(quotation.issueDate), 'dd-MM-yyyy'), 110, 130)
    doc.text(`${quotation.validityDays} días corridos`, 110, 142)

    doc.text('Veltrium Group SpA', 360, 118)
    doc.text('78.393.364-0', 360, 130)
    doc.text('Iquique, Tarapacá', 360, 142)
    doc.text('Visita / Servicio', 360, 154)

    // DATOS DEL CLIENTE (Banner)
    let yPos = 175
    doc.setFillColor(26, 50, 74)
    doc.rect(40, yPos, 530, 18, 'F')
    doc.setFontSize(10)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(255, 255, 255)
    doc.text('DATOS DEL CLIENTE', 45, yPos + 12)
    
    yPos += 30
    autoTable(doc, {
      startY: yPos,
      margin: { left: 40, right: 40 },
      theme: 'plain',
      styles: { fontSize: 8, cellPadding: 4, textColor: [40, 40, 40], lineColor: [230, 230, 230], lineWidth: 0.5 },
      columnStyles: {
        0: { fontStyle: 'normal', cellWidth: 80, textColor: [100, 100, 100] },
        1: { fontStyle: 'normal', textColor: [26, 50, 74] } // Navy values
      },
      body: [
        ['Empresa', quotation.clientName],
        ['RUT', quotation.clientRut || '—'],
        ['Contacto', quotation.clientContact || '—'],
        ['E-mail', quotation.clientEmail || '—'],
      ],
    })

    yPos = (doc as any).lastAutoTable.finalY + 15

    // DESCRIPCIÓN DEL SERVICIO
    doc.setFillColor(26, 50, 74)
    doc.rect(40, yPos, 530, 18, 'F')
    doc.setFontSize(10)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(255, 255, 255)
    doc.text('DESCRIPCIÓN DEL SERVICIO', 45, yPos + 12)

    yPos += 25
    doc.setFont('helvetica', 'italic')
    doc.setTextColor(80, 80, 80)
    doc.setFontSize(9)
    const splitComments = doc.splitTextToSize(quotation.comments || 'Sin comentarios adicionales', 520)
    doc.text(splitComments, 45, yPos)
    yPos += (splitComments.length * 12) + 15

    // DETALLE DE ÍTEMS
    doc.setFillColor(26, 50, 74)
    doc.rect(40, yPos, 530, 18, 'F')
    doc.setFontSize(10)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(255, 255, 255)
    doc.text('DETALLE DE ÍTEMS', 45, yPos + 12)

    yPos += 18
    const tableData = quotation.items.map((item: any) => [
      item.order.toString(),
      item.description,
      item.unit,
      item.quantity.toString(),
      formatCLP(item.unitPrice),
      formatCLP(item.totalItem)
    ])

    autoTable(doc, {
      startY: yPos,
      margin: { left: 40, right: 40 },
      theme: 'grid',
      headStyles: { fillColor: [26, 50, 74], textColor: 255, fontSize: 8, fontStyle: 'bold' },
      bodyStyles: { fontSize: 8, textColor: [40, 40, 40] },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        0: { halign: 'center', cellWidth: 30 },
        1: { halign: 'left' },
        2: { halign: 'center', cellWidth: 50 },
        3: { halign: 'center', cellWidth: 50 },
        4: { halign: 'right', cellWidth: 80 },
        5: { halign: 'right', cellWidth: 80 }
      },
      head: [['N°', 'Descripción del Servicio / Ítem', 'Unidad', 'Cantidad', 'P. Unit. (CLP)', 'Total Ítem (CLP)']],
      body: tableData,
    })

    yPos = (doc as any).lastAutoTable.finalY

    // Totals Box
    doc.setDrawColor(230, 230, 230)
    doc.setFillColor(255, 255, 255)
    doc.rect(380, yPos, 190, 48, 'FD')
    
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(80, 80, 80)
    doc.text('Subtotal Neto:', 385, yPos + 15)
    doc.text(formatCLP(quotation.subtotalNeto), 565, yPos + 15, { align: 'right' })
    
    doc.text('IVA (19%):', 385, yPos + 35)
    doc.text(formatCLP(quotation.ivaAmount), 565, yPos + 35, { align: 'right' })

    yPos += 48
    doc.setFillColor(26, 50, 74)
    doc.rect(380, yPos, 190, 20, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(212, 168, 75) // Dorado Total
    doc.text('TOTAL A PAGAR (CLP):', 385, yPos + 14)
    doc.setTextColor(255, 255, 255)
    doc.text(formatCLP(quotation.totalAmount), 565, yPos + 14, { align: 'right' })

    yPos += 35

    // CONDICIONES COMERCIALES
    doc.setFillColor(26, 50, 74)
    doc.rect(40, yPos, 530, 18, 'F')
    doc.setFontSize(10)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(255, 255, 255)
    doc.text('CONDICIONES COMERCIALES', 45, yPos + 12)

    yPos += 18
    autoTable(doc, {
      startY: yPos,
      margin: { left: 40, right: 40 },
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 5, textColor: [40, 40, 40], lineColor: [230, 230, 230] },
      columnStyles: {
        0: { fontStyle: 'bold', cellWidth: 100, textColor: [80, 80, 80], fillColor: [248, 250, 252] },
        1: { cellWidth: 165 },
        2: { fontStyle: 'bold', cellWidth: 100, textColor: [80, 80, 80], fillColor: [248, 250, 252] },
        3: { cellWidth: 165 },
      },
      body: [
        ['Forma de pago', quotation.paymentTerms || '', 'Plazo ejecución', `${quotation.executionDays || '5'} días hábiles desde aprobación`],
        ['Garantía', `${quotation.warrantyDays} días sobre mano de obra.`, 'Validez oferta', `${quotation.validityDays} días corridos desde emisión`],
        ['No incluye', quotation.excludes || 'Especificar exclusiones', 'Banco / Cuenta', quotation.bankDetails || 'Banco, N° cuenta, tipo, RUT titular']
      ],
    })

    yPos = (doc as any).lastAutoTable.finalY + 15
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(7)
    doc.setTextColor(150, 150, 150)
    doc.text('* Valores expresados en Pesos Chilenos (CLP). IVA (19%) incluido en el TOTAL. · Veltrium Group SpA — RUT 78.393.364-0 — Iquique, Tarapacá', 40, yPos)

    doc.save(`Cotizacion_${quotation.number}.pdf`)
    toast.success('PDF descargado correctamante')
  }

  const handleDuplicate = async () => {
    toast.loading('Duplicando...', { id: 'dup' })
    const res = await duplicateQuotationAction(quotation.id)
    if (res.success) {
      toast.success('Cotización duplicada con nuevo folio', { id: 'dup' })
      router.push(`/quotations/${res.data?.id}/edit`)
    } else {
      toast.error(res.error, { id: 'dup' })
    }
  }

  const handleConvert = async () => {
    if (!confirm('¿Convertir esta cotización en Transacción (Factura por Cobrar)?')) return
    toast.loading('Convirtiendo...', { id: 'conv' })
    const res = await convertToTransactionAction(quotation.id)
    if (res.success) {
      toast.success('Cotización convertida a Transacción', { id: 'conv' })
      router.push('/transactions')
    } else {
      toast.error(res.error, { id: 'conv' })
    }
  }

  const handleStatusApprove = async () => {
    const res = await changeQuotationStatusAction(quotation.id, 'APPROVED')
    if (res.success) {
      toast.success('Estado actualizado a APROBADA')
      router.refresh()
    } else {
      toast.error(res.error)
    }
  }

  return (
    <div className="max-w-4xl mx-auto w-full mb-20 space-y-4">
      {/* Barra de utilidades fuera del PDF */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 rounded-lg shadow-sm border">
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={() => router.push('/quotations')}>
            <ArrowLeft className="w-4 h-4 mr-2" /> Atrás
          </Button>
          <div className="h-6 w-px bg-slate-200" />
          <span className="text-sm font-semibold text-slate-800 ml-2">Acciones para {quotation.number}</span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium">Estado: {quotation.status}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={handleDownloadPDF} className="gap-2">
            <Download className="w-4 h-4" /> Generar PDF
          </Button>
          <Button variant="outline" onClick={handleDuplicate} className="gap-2">
            <Copy className="w-4 h-4" /> Duplicar
          </Button>
          {quotation.status !== 'CONVERTED' && (
            <Link href={`/quotations/${quotation.id}/edit`}>
              <Button variant="outline" className="gap-2">
                <Edit className="w-4 h-4" /> Editar
              </Button>
            </Link>
          )}
          {quotation.status === 'SENT' || quotation.status === 'DRAFT' ? (
            <Button onClick={handleStatusApprove} className="bg-green-600 hover:bg-green-700 gap-2">
              <CheckCircle className="w-4 h-4" /> Marcar Aprobada
            </Button>
          ) : null}
          {quotation.status === 'APPROVED' && (
            <Button onClick={handleConvert} className="bg-purple-600 hover:bg-purple-700 gap-2">
              <CheckCircle className="w-4 h-4" /> Facturar (Convertir)
            </Button>
          )}
        </div>
      </div>

      {/* DOCUMENTO RENDERIZADO EN PANTALLA (Imita el PDF exactamente como la imagen) */}
      {/* Arial, fondo blanco, 1px borde, estilo corporativo */}
      <div 
        ref={printRef}
        className="bg-white border text-left mx-auto shadow-sm"
        style={{ width: '800px', minHeight: '1000px', fontFamily: 'Arial, Helvetica, sans-serif' }}
      >
        {/* Header - Image Replica */}
        <div className="flex bg-white h-24 border-b-2 border-b-[#1A324A]">
          {/* Logo Box */}
          <div className="w-64 bg-[#1A324A] flex items-center justify-center">
            {transparentLogo ? (
              <img src={transparentLogo} alt="Veltrium Group" className="h-[90px] object-contain" />
            ) : (
              <img src="/Veltrium.png" alt="Veltrium Group" className="h-[90px] object-contain mix-blend-screen" />
            )}
          </div>
          {/* Title Box */}
          <div className="flex-1 flex flex-col justify-center pl-8">
            <h2 className="text-[22px] font-bold text-[#1A324A] tracking-wider m-0">COTIZACIÓN DE SERVICIOS</h2>
            <p className="text-[11px] text-slate-500 mt-1">Servicios Técnicos Industriales · Automatización · Refrigeración · Instrumentación</p>
          </div>
        </div>

        <div className="p-8 space-y-6 text-[#333333]">
          
          {/* Info Blocks */}
          <div className="flex justify-between text-[11px]">
            <div className="w-[45%]">
              <p className="text-[9px] font-bold text-slate-400 mb-1">DATOS DE LA COTIZACIÓN</p>
              <div className="grid grid-cols-[100px_1fr] gap-y-1">
                <span className="font-semibold text-slate-500">N° Cotización:</span>
                <span className="font-bold text-[#1A324A]">{quotation.number}</span>
                <span className="font-semibold text-slate-500">Fecha:</span>
                <span className="font-bold text-[#1A324A]">{format(new Date(quotation.issueDate), 'dd-MM-yyyy')}</span>
                <span className="font-semibold text-slate-500">Validez:</span>
                <span className="font-bold text-[#1A324A]">{quotation.validityDays} días corridos</span>
              </div>
            </div>
            <div className="w-[45%]">
              <p className="text-[9px] font-bold text-slate-400 mb-1">EMITIDO POR</p>
              <div className="grid grid-cols-[80px_1fr] gap-y-1">
                <span className="font-semibold text-slate-500">Empresa:</span>
                <span className="font-bold text-[#1A324A]">Veltrium Group SpA</span>
                <span className="font-semibold text-slate-500">RUT:</span>
                <span className="font-bold text-[#1A324A]">78.393.364-0</span>
                <span className="font-semibold text-slate-500">Ciudad:</span>
                <span className="font-bold text-[#1A324A]">Iquique, Tarapacá</span>
                <span className="font-semibold text-slate-500">Tipo:</span>
                <span className="font-bold text-[#1A324A]">Visita / Servicio</span>
              </div>
            </div>
          </div>

          {/* DATOS DEL CLIENTE */}
          <div>
            <div className="bg-[#1A324A] text-white px-3 py-1.5 font-bold text-[11px]">DATOS DEL CLIENTE</div>
            <div className="grid grid-cols-2 text-[11px] border-b border-x border-slate-200">
              <div className="p-2 border-r border-slate-200 grid grid-cols-[80px_1fr] border-b">
                <span className="text-slate-500 font-semibold">Empresa</span>
                <span className="text-[#1A324A] font-medium uppercase">{quotation.clientName}</span>
              </div>
              <div className="p-2 border-b border-slate-200 grid grid-cols-[80px_1fr]">
                <span className="text-slate-500 font-semibold">RUT</span>
                <span className="text-[#1A324A]">{quotation.clientRut || '—'}</span>
              </div>
              <div className="p-2 border-r border-slate-200 grid grid-cols-[80px_1fr]">
                <span className="text-slate-500 font-semibold">Contacto</span>
                <span className="text-[#1A324A] uppercase">{quotation.clientContact || '—'}</span>
              </div>
              <div className="p-2 grid grid-cols-[80px_1fr]">
                <span className="text-slate-500 font-semibold">E-mail</span>
                <span className="text-[#1A324A]">{quotation.clientEmail || '—'}</span>
              </div>
            </div>
          </div>

          {/* DESCRIPCION DEL SERVICIO */}
          <div>
            <div className="bg-[#1A324A] text-white px-3 py-1.5 font-bold text-[11px]">DESCRIPCIÓN DEL SERVICIO</div>
            <div className="p-3 text-[11px] border border-slate-200 border-t-0 font-medium italic text-slate-700 bg-slate-50">
              {quotation.comments || 'Sin descripción detallada.'}
            </div>
          </div>

          {/* DETALLES DE ITEMS */}
          <div>
            <div className="bg-[#1A324A] text-white px-3 py-1.5 font-bold text-[11px] grid grid-cols-[30px_1fr_60px_60px_90px_100px] gap-2">
              <span className="text-center">N°</span>
              <span>Descripción del Servicio / Ítem</span>
              <span className="text-center">Unidad</span>
              <span className="text-center">Cantidad</span>
              <span className="text-right">P. Unit. (CLP)</span>
              <span className="text-right">Total Ítem (CLP)</span>
            </div>
            <div className="border border-slate-200 border-t-0 text-[11px]">
              {quotation.items.map((item: any, i: number) => (
                <div key={item.id} className={`grid grid-cols-[30px_1fr_60px_60px_90px_100px] gap-2 py-2 px-3 items-center ${i % 2 !== 0 ? 'bg-slate-50' : 'bg-white'}`}>
                  <span className="text-center text-slate-700 font-medium">{item.order}</span>
                  <span className="text-slate-800">{item.description}</span>
                  <span className="text-center text-slate-700">{item.unit}</span>
                  <span className="text-center text-slate-700">{item.quantity}</span>
                  <span className="text-right text-slate-700">{formatCLP(item.unitPrice)}</span>
                  <span className="text-right text-slate-700">{formatCLP(item.totalItem)}</span>
                </div>
              ))}

              {/* Totales */}
              <div className="flex">
                <div className="flex-1 border-t border-slate-200"></div>
                <div className="w-[200px] border-l border-t border-slate-200 bg-white">
                  <div className="flex justify-between py-1.5 px-3 border-b border-slate-200">
                    <span className="text-slate-600">Subtotal Neto:</span>
                    <span className="font-semibold">{formatCLP(quotation.subtotalNeto)}</span>
                  </div>
                  <div className="flex justify-between py-1.5 px-3">
                    <span className="text-slate-600">IVA (19%):</span>
                    <span className="font-semibold">{formatCLP(quotation.ivaAmount)}</span>
                  </div>
                  <div className="bg-[#1A324A] text-white flex justify-between py-2 px-3 font-bold">
                    <span className="text-[#B8860B]">TOTAL A PAGAR (CLP):</span>
                    <span>{formatCLP(quotation.totalAmount)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* CONDICIONES COMERCIALES */}
          <div>
            <div className="bg-[#1A324A] text-white px-3 py-1.5 font-bold text-[11px]">CONDICIONES COMERCIALES</div>
            <div className="grid grid-cols-2 text-[11px] border-b border-x border-slate-200 text-slate-800">
              <div className="flex border-b border-slate-200">
                <div className="w-[120px] bg-slate-50 font-bold p-2 border-r border-slate-200 text-slate-600">Forma de pago</div>
                <div className="flex-1 p-2 border-r border-slate-200">{quotation.paymentTerms || '—'}</div>
              </div>
              <div className="flex border-b border-slate-200">
                <div className="w-[120px] bg-slate-50 font-bold p-2 border-r border-slate-200 text-slate-600">Plazo ejecución</div>
                <div className="flex-1 p-2">[{quotation.executionDays || 'X'}] días hábiles desde aprobación</div>
              </div>
              <div className="flex border-b border-slate-200">
                <div className="w-[120px] bg-slate-50 font-bold p-2 border-r border-slate-200 text-slate-600 items-center flex">Garantía</div>
                <div className="flex-1 p-2 border-r border-slate-200">{quotation.warrantyDays} días sobre mano de obra. Repuestos según fabricante.</div>
              </div>
              <div className="flex border-b border-slate-200">
                <div className="w-[120px] bg-slate-50 font-bold p-2 border-r border-slate-200 text-slate-600 items-center flex">Validez oferta</div>
                <div className="flex-1 p-2">{quotation.validityDays} días corridos desde emisión</div>
              </div>
              <div className="flex border-b border-slate-200">
                <div className="w-[120px] bg-slate-50 font-bold p-2 border-r border-slate-200 text-slate-600">No incluye</div>
                <div className="flex-1 p-2 border-r border-slate-200">{quotation.excludes || '[Especificar exclusiones]'}</div>
              </div>
              <div className="flex border-b border-slate-200">
                <div className="w-[120px] bg-slate-50 font-bold p-2 border-r border-slate-200 text-slate-600">Banco / Cuenta</div>
                <div className="flex-1 p-2">{quotation.bankDetails || '[Banco, N° cuenta, tipo, RUT titular]'}</div>
              </div>
            </div>
            <div className="mt-2 text-[9px] text-slate-400 italic font-medium px-1">
              * Valores expresados en Pesos Chilenos (CLP). IVA (19%) incluido en el TOTAL. · Veltrium Group SpA — RUT 78.393.364-0 — Iquique, Tarapacá
            </div>
          </div>

        </div>
      </div>
    </div>
  )
}
