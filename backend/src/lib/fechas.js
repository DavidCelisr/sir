// Manejo de fechas de calendario (AAAA-MM-DD) según la hora de Colombia.
// PostgreSQL devuelve las columnas DATE como Date a medianoche UTC; se usa UTC
// para convertirlas a texto sin alterar el día.
const ZONA = 'America/Bogota';
const FORMATO_ISO = /^\d{4}-\d{2}-\d{2}$/;

// Obtener la fecha actual según el calendario de Colombia.
export const hoyBogota = () => new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date());

// Validar que el texto tenga formato ISO y corresponda a una fecha real.
// Devuelve la fecha original si es válida o null si no lo es.
export function fechaValida(valor) {
  if (typeof valor !== 'string' || !FORMATO_ISO.test(valor)) return null;
  const fecha = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor ? valor : null;
}

// Convertir una fecha ISO a Date para almacenarla en PostgreSQL
export const aFechaDB = (iso) => new Date(`${iso}T00:00:00Z`);
// Convertir una fecha de PostgreSQL a texto AAAA-MM-DD sin alterar el día.
export const deFechaDB = (fecha) => (fecha ? fecha.toISOString().slice(0, 10) : null);