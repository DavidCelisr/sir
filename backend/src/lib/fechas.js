// Fechas de calendario (AAAA-MM-DD) en hora de Colombia. Las columnas DATE de PostgreSQL llegan
// como Date a medianoche UTC: se convierten a texto con UTC para que el huso no mueva el día.
const ZONA = 'America/Bogota';
const FORMATO_ISO = /^\d{4}-\d{2}-\d{2}$/;

// Hoy según el calendario de Colombia, sin importar la zona del servidor
export const hoyBogota = () => new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date());

// Devuelve el mismo texto si es una fecha real de calendario (rechaza 2026-02-31), o null
export function fechaValida(valor) {
  if (typeof valor !== 'string' || !FORMATO_ISO.test(valor)) return null;
  const fecha = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor ? valor : null;
}

export const aFechaDB = (iso) => new Date(`${iso}T00:00:00Z`);
export const deFechaDB = (fecha) => (fecha ? fecha.toISOString().slice(0, 10) : null);