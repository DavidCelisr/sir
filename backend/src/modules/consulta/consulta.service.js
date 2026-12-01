import { prisma } from '../../lib/prisma.js';
import { ErrorNegocio } from '../../lib/errores.js';
import { nombreDeEmpresa } from '../../lib/empresa.js';
import { ESTADOS_PUBLICOS, MENSAJE_NO_ENCONTRADO } from './consulta.texto.js';

// UUID v4, el formato del token público. Se valida ANTES de consultar: un texto que no es un UUID haría fallar
// la consulta a PostgreSQL, y el mensaje de error distinguiría «mal formado» de «no existe».
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Consulta pública. Devuelve SOLO lo que el cliente puede ver: estado actual, fecha y hora de apertura,
// nombre de la empresa y la sede. Nunca el número de caso, propietario, diagnóstico, serial, notas, materiales,
// servicios, valores, factura, datos del cliente ni el historial. Solo LEE; no depende de que la empresa esté activa.
// Un token mal formado y uno inexistente responden exactamente igual.
export async function consultarCaso(token) {
  if (!UUID_V4.test(token)) throw new ErrorNegocio(404, MENSAJE_NO_ENCONTRADO);

  const caso = await prisma.caso.findUnique({
    where: { tokenPublico: token.toLowerCase() },
    select: { empresaId: true, estado: true, creadoEn: true, sedeNombre: true, sedeCiudad: true, sedeDireccion: true },
  });
  if (!caso) throw new ErrorNegocio(404, MENSAJE_NO_ENCONTRADO);

  const estado = ESTADOS_PUBLICOS[caso.estado];
  return {
    empresa: await nombreDeEmpresa(caso.empresaId),
    estado: { codigo: caso.estado, etiqueta: estado.etiqueta, explicacion: estado.explicacion },
    apertura: caso.creadoEn,
    sede: { nombre: caso.sedeNombre, ciudad: caso.sedeCiudad, direccion: caso.sedeDireccion },
  };
}