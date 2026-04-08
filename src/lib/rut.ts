/**
 * Utilidades para validación y formateo de RUT chileno
 * Algoritmo módulo 11 — estándar SII
 */

/** Elimina puntos, guiones y espacios */
function clean(rut: string): string {
  return rut.replace(/[\.\-\s]/g, '').toUpperCase()
}

/** Calcula el dígito verificador para un cuerpo numérico */
function calcDv(body: string): string {
  const digits = body.split('').reverse()
  const factors = [2, 3, 4, 5, 6, 7]
  const sum = digits.reduce((acc, d, i) => acc + parseInt(d) * factors[i % factors.length], 0)
  const remainder = 11 - (sum % 11)
  if (remainder === 11) return '0'
  if (remainder === 10) return 'K'
  return String(remainder)
}

/**
 * Valida que un RUT chileno sea real (formato + dígito verificador).
 * Acepta: "12.345.678-9", "12345678-9", "123456789" (sin guión)
 * Retorna true si es válido.
 */
export function isValidRut(rut: string): boolean {
  if (!rut || rut.trim() === '') return false

  const cleaned = clean(rut)

  // Debe tener entre 7 y 9 caracteres (ej: 1234567K o 123456789)
  if (!/^\d{7,8}[0-9K]$/.test(cleaned)) return false

  const body = cleaned.slice(0, -1)
  const dv = cleaned.slice(-1)

  return calcDv(body) === dv
}

/**
 * Formatea un RUT limpio al formato estándar: XX.XXX.XXX-Y
 * Si el RUT es inválido retorna el string original.
 */
export function formatRut(rut: string): string {
  if (!rut) return rut
  const cleaned = clean(rut)
  if (!/^\d{7,8}[0-9K]$/.test(cleaned)) return rut

  const body = cleaned.slice(0, -1)
  const dv = cleaned.slice(-1)

  // Separar miles
  const formatted = body.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${formatted}-${dv}`
}
