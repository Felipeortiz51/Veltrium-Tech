/**
 * SimpleAPI — Integración DTE Chile (SII)
 * Requiere env vars: SIMPLEAPI_URL, SIMPLEAPI_TOKEN
 * Documentación: https://docs.simpleapi.cl
 */

export interface DteReceptor {
  rut: string
  razonSocial: string
  giro?: string
  direccion?: string
  comuna?: string
  ciudad?: string
  email?: string
}

export interface DteDetalle {
  nombre: string
  cantidad: number
  precioUnitario: number
  descuentoPct?: number
}

export interface DtePayload {
  tipoDte: 33 | 34          // 33 = Factura Afecta, 34 = Factura Exenta
  receptor: DteReceptor
  detalles: DteDetalle[]
  referencia?: string        // N° cotización para referencia en el DTE
}

export interface DteResponse {
  folio: number
  xmlUrl: string
  pdfUrl: string
  estado: string             // "Aceptado" | "Rechazado" | "Pendiente"
}

export async function emitirDte(payload: DtePayload): Promise<DteResponse> {
  const apiUrl = process.env.SIMPLEAPI_URL
  const apiToken = process.env.SIMPLEAPI_TOKEN

  if (!apiUrl || !apiToken) {
    throw new Error('SIMPLEAPI_URL y SIMPLEAPI_TOKEN son requeridos en las variables de entorno.')
  }

  const body = {
    TipoDTE: payload.tipoDte,
    Receptor: {
      RUTRecep: payload.receptor.rut,
      RznSocRecep: payload.receptor.razonSocial,
      GiroRecep: payload.receptor.giro || 'Sin giro',
      DirRecep: payload.receptor.direccion || '',
      CmnaRecep: payload.receptor.comuna || '',
      CiudadRecep: payload.receptor.ciudad || '',
      CorreoRecep: payload.receptor.email || '',
    },
    Detalle: payload.detalles.map((d, i) => ({
      NroLinDet: i + 1,
      NmbItem: d.nombre,
      QtyItem: d.cantidad,
      PrcItem: d.precioUnitario,
      DescuentoPct: d.descuentoPct || 0,
    })),
    Referencia: payload.referencia
      ? [{ TpoDocRef: 801, FolioRef: payload.referencia, RazonRef: `Cotización ${payload.referencia}` }]
      : undefined,
  }

  const res = await fetch(`${apiUrl}/dte/emitir`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiToken}`,
    },
    body: JSON.stringify(body),
  })

  if (!res.ok) {
    const err = await res.text()
    throw new Error(`SimpleAPI error ${res.status}: ${err}`)
  }

  const data = await res.json()

  return {
    folio: data.folio,
    xmlUrl: data.xml_url || data.xmlUrl || '',
    pdfUrl: data.pdf_url || data.pdfUrl || '',
    estado: data.estado || 'Pendiente',
  }
}
