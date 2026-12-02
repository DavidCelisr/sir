// Fecha de calendario AAAA-MM-DD (sin hora) a texto legible: "2026-12-31" -> "31 dic 2026".
// Se formatea en UTC para que la zona horaria del navegador no mueva el día.
const FORMATO = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeZone: 'UTC' })
export const fechaDia = (iso) => (iso ? FORMATO.format(new Date(`${iso}T00:00:00Z`)) : '—')