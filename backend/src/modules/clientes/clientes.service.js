import { prisma } from '../../lib/prisma.js';
import { ErrorNegocio } from '../../lib/errores.js';
import { normalizarDocumento } from '../../lib/documentos.js';
import { codigoCaso } from '../../lib/casos.js';
import { codigoCotizacion } from '../cotizaciones/cotizaciones.texto.js';
import { POR_PAGINA } from './clientes.validacion.js';

const MSG_NO_ENCONTRADO = 'Cliente no encontrado';
const MSG_DOCUMENTO_REPETIDO = 'Ya existe un cliente con ese documento en la empresa';

// Cuántos registros muestra cada historial de la ficha: los más recientes, con el total real aparte
export const LIMITE_HISTORIAL = 50;

// Lo que se ve en los resultados de la búsqueda
const aResumen = (c) => ({
  id: c.id, nombre: c.nombre, tipoDocumento: c.tipoDocumento, numeroDocumento: c.numeroDocumento,
});

// Datos personales y de contacto de la ficha. Los historiales de casos y de cotizaciones tienen sus
// propias consultas (listarCasosDelCliente y listarCotizacionesDelCliente), protegidas por rol.
const aFicha = (c) => ({
  ...aResumen(c), correo: c.correo, telefono: c.telefono, departamento: c.departamento, ciudad: c.ciudad, direccion: c.direccion,
});

// Busca clientes de la empresa por nombre o por documento (los tres roles).
// empresaId viene del token.
export async function buscarClientes({ empresaId }, { busqueda, pagina }) {
  // El documento se busca normalizado: quien escribe "1.012.345" encuentra a "1012345678"
  const documento = normalizarDocumento(busqueda);
  const where = {
    empresaId,
    OR: [
      { nombre: { contains: busqueda, mode: 'insensitive' } },
      ...(documento ? [{ numeroDocumento: { contains: documento } }] : []),
    ],
  };

  const [total, clientes] = await Promise.all([
    prisma.cliente.count({ where }),
    prisma.cliente.findMany({
      where,
      orderBy: [{ nombre: 'asc' }, { id: 'asc' }],
      skip: (pagina - 1) * POR_PAGINA,
      take: POR_PAGINA,
    }),
  ]);

  return {
    clientes: clientes.map(aResumen),
    total, pagina, porPagina: POR_PAGINA, totalPaginas: Math.max(1, Math.ceil(total / POR_PAGINA)),
  };
}

// Ficha de un cliente. Si es de otra empresa responde "no encontrado" y no "prohibido",
// para no confirmar que existe.
export async function obtenerCliente({ empresaId }, id) {
  const cliente = await prisma.cliente.findFirst({ where: { id, empresaId } });
  if (!cliente) throw new ErrorNegocio(404, MSG_NO_ENCONTRADO);
  return aFicha(cliente);
}

// Recupera un cliente por tipo y número de documento, para no volver a escribir sus datos al crear una
// cotización o un caso. Un 404 aquí NO es un error: significa que es un cliente nuevo.
export async function buscarPorDocumento({ empresaId }, { tipoDocumento, numeroDocumento }) {
  const cliente = await prisma.cliente.findUnique({
    where: { empresaId_tipoDocumento_numeroDocumento: { empresaId, tipoDocumento, numeroDocumento } },
  });
  if (!cliente) throw new ErrorNegocio(404, 'No hay un cliente registrado con ese documento');
  return aFicha(cliente);
}

// Corrige los datos de un cliente (Administrador y Técnico Líder). Los cambios afectan solo a los
// datos ACTUALES del cliente: las cotizaciones guardan su propia copia y no se alteran.
// El documento también puede corregirse (errores de digitación), con la misma comprobación de unicidad.
export async function editarCliente({ empresaId }, id, datos) {
  // Mensaje claro si otro cliente de la empresa ya tiene ese documento
  const repetido = await prisma.cliente.findFirst({
    where: { empresaId, tipoDocumento: datos.tipoDocumento, numeroDocumento: datos.numeroDocumento, id: { not: id } },
    select: { id: true },
  });
  if (repetido) throw new ErrorNegocio(409, MSG_DOCUMENTO_REPETIDO);

  try {
    // La condición incluye empresaId: no se puede editar el cliente de otra empresa
    const resultado = await prisma.cliente.updateMany({ where: { id, empresaId }, data: datos });
    if (resultado.count === 0) throw new ErrorNegocio(404, MSG_NO_ENCONTRADO);
  } catch (error) {
    // Dos ediciones simultáneas con el mismo documento: el índice único de PostgreSQL decide cuál gana
    if (error.code === 'P2002') throw new ErrorNegocio(409, MSG_DOCUMENTO_REPETIDO);
    throw error;
  }

  return aFicha(await prisma.cliente.findFirst({ where: { id, empresaId } }));
}

// ---------- Historiales de la ficha ----------

// Comprueba que el cliente exista en la empresa. Sin esto, un cliente inexistente (o de otra empresa) devolvería una
// lista vacía en vez de 404, y no se podría distinguir de un cliente sin historial.
async function exigirCliente(empresaId, id) {
  const cliente = await prisma.cliente.findFirst({ where: { id, empresaId }, select: { id: true } });
  if (!cliente) throw new ErrorNegocio(404, MSG_NO_ENCONTRADO);
}

// Casos del cliente, los más recientes primero (los tres roles). Misma información que la bandeja y sin importes.
// La sede es la de la fotografía del caso. El token público NUNCA se devuelve.
export async function listarCasosDelCliente({ empresaId }, id) {
  await exigirCliente(empresaId, id);
  const where = { empresaId, clienteId: id };

  const [total, casos] = await Promise.all([
    prisma.caso.count({ where }),
    prisma.caso.findMany({
      where,
      include: { propietario: { select: { nombre: true } } },
      orderBy: [{ creadoEn: 'desc' }, { id: 'desc' }],
      take: LIMITE_HISTORIAL,
    }),
  ]);

  return {
    casos: casos.map((c) => ({
      id: c.id,
      numero: c.numero,
      codigo: codigoCaso(c.numero),
      estado: c.estado,
      origen: c.origen,
      sede: `${c.sedeNombre} · ${c.sedeCiudad}`,
      fecha: c.creadoEn, // fecha y hora de apertura
      propietario: c.propietario?.nombre ?? 'Sistema', // sin usuario = propietario base «Sistema»
    })),
    total, limite: LIMITE_HISTORIAL,
  };
}

// Cotizaciones del cliente, las más recientes primero, aceptadas o no (solo Administrador y Técnico Líder: lo aplica la
// ruta). Misma información que el listado de Cotizaciones. La sede es la copia guardada en la cotización y los
// importes viajan como TEXTO.
export async function listarCotizacionesDelCliente({ empresaId }, id) {
  await exigirCliente(empresaId, id);
  const where = { empresaId, clienteId: id };

  const [total, cotizaciones] = await Promise.all([
    prisma.cotizacion.count({ where }),
    prisma.cotizacion.findMany({
      where,
      orderBy: [{ creadaEn: 'desc' }, { id: 'desc' }],
      take: LIMITE_HISTORIAL,
    }),
  ]);

  return {
    cotizaciones: cotizaciones.map((c) => ({
      id: c.id,
      numero: c.numero,
      codigo: codigoCotizacion(c.numero),
      fecha: c.creadaEn,
      sede: c.sedeNombre ? `${c.sedeNombre} · ${c.sedeCiudad}` : null, // las anteriores a las sedes no la tienen
      total: c.total.toString(),
      creadaPor: c.creadaPorNombre,
    })),
    total, limite: LIMITE_HISTORIAL,
  };
}
