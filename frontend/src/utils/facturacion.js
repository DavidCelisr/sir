// Fechas y duraciones del módulo de Facturación.
// Los períodos son fechas AAAA-MM-DD en hora de Colombia, inclusive en los dos extremos.
const ZONA = 'America/Bogota'
export const MAX_DIAS = 366 // límite TÉCNICO del módulo, el mismo que valida el backend
const DIA_MS = 24 * 60 * 60 * 1000
const FORMATO_ISO = /^\d{4}-\d{2}-\d{2}$/

// Las cuentas de calendario se hacen en UTC para que el horario del navegador no mueva ningún día
const deTexto = (iso) => new Date(`${iso}T00:00:00Z`)
const aTexto = (fecha) => fecha.toISOString().slice(0, 10)

// Hoy según el calendario de Colombia, sin importar la zona del computador
export function hoy() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date())
}

// Devuelve el mismo texto si es una fecha real de calendario (rechaza 2026-02-31), o null
export function fechaValida(valor) {
  if (typeof valor !== 'string' || !FORMATO_ISO.test(valor)) return null
  const fecha = deTexto(valor)
  return !Number.isNaN(fecha.getTime()) && aTexto(fecha) === valor ? valor : null
}

export function periodoHoy() {
  const dia = hoy()
  return { desde: dia, hasta: dia }
}

// Del primer día del mes en curso hasta hoy. Es el período por defecto.
export function periodoEsteMes() {
  const dia = hoy()
  return { desde: `${dia.slice(0, 8)}01`, hasta: dia }
}

export function periodoMesAnterior() {
  const primero = deTexto(`${hoy().slice(0, 8)}01`)
  const ultimo = new Date(primero.getTime() - DIA_MS)
  const inicio = new Date(Date.UTC(ultimo.getUTCFullYear(), ultimo.getUTCMonth(), 1))
  return { desde: aTexto(inicio), hasta: aTexto(ultimo) }
}

// Mensaje de error del período, o '' si es válido. Las mismas reglas que el backend (el backend es quien manda).
export function errorDePeriodo(desde, hasta) {
  if (!fechaValida(desde) || !fechaValida(hasta)) return 'Indique las dos fechas del período.'
  const dias = (deTexto(hasta) - deTexto(desde)) / DIA_MS + 1
  if (dias < 1) return 'La fecha «Desde» no puede ser posterior a «Hasta».'
  if (dias > MAX_DIAS) return `El período no puede pasar de ${MAX_DIAS} días.`
  return ''
}

// Segundos -> texto corto: «3 d 4 h», «5 h 12 min», «40 min». Sin cierres en el período llega null.
export function duracion(segundos) {
  if (segundos === null || segundos === undefined) return '—'
  const minutos = Math.floor(segundos / 60)
  if (minutos < 1) return 'Menos de 1 min'
  const dias = Math.floor(minutos / 1440)
  const horas = Math.floor((minutos % 1440) / 60)
  const resto = minutos % 60
  if (dias > 0) return `${dias} d ${horas} h`
  if (horas > 0) return `${horas} h ${resto} min`
  return `${resto} min`
}
