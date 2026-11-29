import { prisma } from '../../lib/prisma.js';
import { ErrorNegocio } from '../../lib/errores.js';
import { enviarCorreo } from '../../lib/correo.js';
import { normalizarDocumento } from '../../lib/documentos.js';
import { nombreDeEmpresa } from '../../lib/empresa.js';
import { ESTADOS_TERMINALES, MAX_NUMERO_CASO, codigoCaso } from '../../lib/casos.js';
import { codigoCotizacion } from '../cotizaciones/cotizaciones.texto.js';
import { POR_PAGINA } from './casos.validacion.js';

const INCLUIR = {
  cliente: true,
  cotizacion: { select: { id: true, numero: true } },
  propietario: { select: { id: true, nombre: true } },
};

// Resumen de un diagnóstico para la bandeja
const resumir = (t) => {
  if (!t) return null;
  const plano = t.replace(/\s+/g, ' ');
  return plano.length > 140 ? `${plano.slice(0, 140).trimEnd()}…` : plano;
};

// Una fila de la bandeja. El token público NUNCA se devuelve.
const aResumen = (c) => ({
  id: c.id,
  numero: c.numero,
  codigo: codigoCaso(c.numero),
  estado: c.estado,
  origen: c.origen,
  sede: `${c.sedeNombre} · ${c.sedeCiudad}`, // la sede de la fotografía del caso
  contacto: c.cliente.nombre,
  diagnostico: resumir(c.diagnostico),
  fecha: c.creadoEn, // fecha de llegada
  propietarioId: c.propietarioId,
  propietario: c.propietario?.nombre ?? 'Sistema', // sin usuario = propietario base «Sistema»
});

// Detalle de un caso. Los datos del cliente son los ACTUALES (se corrigen desde el detalle del caso.
// El Técnico no accede a Cotizaciones: ve que el caso viene de una cotización, pero no su número.
const aDetalle = (c, rol) => ({
  id: c.id,
  numero: c.numero,
  codigo: codigoCaso(c.numero),
  estado: c.estado,
  origen: c.origen,
  cotizacion: c.cotizacion && rol !== 'TECNICO'
    ? { id: c.cotizacion.id, codigo: codigoCotizacion(c.cotizacion.numero) }
    : null,
  cliente: {
    id: c.cliente.id,
    tipoDocumento: c.cliente.tipoDocumento,
    numeroDocumento: c.cliente.numeroDocumento,
    nombre: c.cliente.nombre,
    correo: c.cliente.correo,
    telefono: c.cliente.telefono,
    departamento: c.cliente.departamento,
    ciudad: c.cliente.ciudad,
    direccion: c.cliente.direccion,
  },
  sede: {
    id: c.sedeId,
    nombre: c.sedeNombre,
    direccion: c.sedeDireccion,
    departamento: c.sedeDepartamento,
    ciudad: c.sedeCiudad,
  },
  diagnostico: c.diagnostico,
  serial: c.serial,
  propietarioId: c.propietarioId,
  propietario: c.propietario?.nombre ?? 'Sistema',
  creadoPor: c.creadoPorNombre,
  fecha: c.creadoEn,
});

// ---------- Consulta ----------

// Las fechas del filtro son de Colombia (UTC-5, sin horario de verano). «Hasta» incluye todo ese día.
const inicioDelDia = (iso) => new Date(`${iso}T00:00:00-05:00`);
const DIA_MS = 24 * 60 * 60 * 1000;

// Bandeja de casos. Los TRES roles ven TODOS los casos de la empresa. La vista «mis» muestra solo
// los casos ABIERTOS cuyo propietario es quien consulta. empresaId y usuarioId vienen del token.
export async function listarCasos(
  { empresaId, usuarioId },
  { busqueda, pagina, vista, estado, sedeId, propietario, desde, hasta },
) {
  const documento = normalizarDocumento(busqueda); // "1.012.345" encuentra "1012345678"
  const coincidencia = /^0*(\d{1,8})$/.exec(busqueda); // "00000123" y "123" son el mismo número
  const numero = coincidencia ? Number(coincidencia[1]) : null;

  // Cada condición opcional solo se agrega si llegó: con "undefined" Prisma ignoraría la condición
  const condiciones = [{ empresaId }];
  if (vista === 'mis') condiciones.push({ propietarioId: usuarioId, estado: { notIn: ESTADOS_TERMINALES } });
  if (estado) condiciones.push({ estado });
  if (sedeId) condiciones.push({ sedeId });
  if (propietario === 'sistema') condiciones.push({ propietarioId: null }); // sin técnico asignado
  else if (propietario) condiciones.push({ propietarioId: propietario });
  if (desde || hasta) {
    condiciones.push({
      creadoEn: {
        ...(desde ? { gte: inicioDelDia(desde) } : {}),
        ...(hasta ? { lt: new Date(inicioDelDia(hasta).getTime() + DIA_MS) } : {}),
      },
    });
  }
  if (busqueda) {
    condiciones.push({
      OR: [
        { cliente: { nombre: { contains: busqueda, mode: 'insensitive' } } },
        ...(documento ? [{ cliente: { numeroDocumento: { contains: documento } } }] : []),
        ...(numero ? [{ numero }] : []),
      ],
    });
  }
  const where = { AND: condiciones };

  const [total, casos] = await Promise.all([
    prisma.caso.count({ where }),
    prisma.caso.findMany({
      where,
      include: INCLUIR,
      orderBy: [{ creadoEn: 'desc' }, { id: 'desc' }],
      skip: (pagina - 1) * POR_PAGINA,
      take: POR_PAGINA,
    }),
  ]);

  return {
    casos: casos.map(aResumen),
    total, pagina, porPagina: POR_PAGINA, totalPaginas: Math.max(1, Math.ceil(total / POR_PAGINA)),
  };
}

// Detalle de un caso. Si es de otra empresa responde "no encontrado" y no "prohibido", para no confirmar que existe.
export async function obtenerCaso({ empresaId, rol }, id) {
  const caso = await prisma.caso.findFirst({ where: { id, empresaId }, include: INCLUIR });
  if (!caso) throw new ErrorNegocio(404, 'Caso no encontrado');
  return aDetalle(caso, rol);
}

// ---------- Crear ----------

// Siguiente número de caso de la empresa. Se llama DENTRO de la transacción: el UPDATE deja la fila del
// contador bloqueada hasta confirmar. Dos casos simultáneos quedan en fila y nunca repiten número; si la creación
// falla, el incremento se revierte y no queda un hueco.
async function siguienteNumero(tx, empresaId) {
  await tx.contadorCaso.createMany({ data: [{ empresaId }], skipDuplicates: true });
  await tx.contadorCaso.updateMany({ where: { empresaId }, data: { ultimo: { increment: 1 } } });
  const fila = await tx.contadorCaso.findUnique({ where: { empresaId } });
  if (fila.ultimo > MAX_NUMERO_CASO) {
    // Se lanza dentro de la transacción: el incremento se revierte
    throw new ErrorNegocio(409, 'La empresa alcanzó el límite de casos (99.999.999)');
  }
  return fila.ultimo;
}

// Fotografía de una sede ACTIVA de ESTA empresa. Una sede inexistente, de otra empresa o eliminada no se puede elegir.
async function sedeActiva(tx, empresaId, sedeId) {
  const sede = await tx.sede.findFirst({ where: { id: sedeId, empresaId, activo: true } });
  if (!sede) throw new ErrorNegocio(409, 'La sede elegida ya no está disponible (no existe o fue eliminada). Elija otra sede');
  return { id: sede.id, nombre: sede.nombre, direccion: sede.direccion, departamento: sede.departamento, ciudad: sede.ciudad };
}

// Obtiene al cliente o lo crea. Si ya existe, se usan SUS datos almacenados y se ignoran los del cuerpo:
// las correcciones se hacen desde el detalle de un caso. createMany + skipDuplicates (ON CONFLICT DO NOTHING):
// si otro caso registró al mismo cliente un instante antes, no anula la transacción: simplemente se reutiliza.
async function obtenerOCrearCliente(tx, empresaId, datos) {
  const clave = {
    empresaId_tipoDocumento_numeroDocumento: {
      empresaId, tipoDocumento: datos.tipoDocumento, numeroDocumento: datos.numeroDocumento,
    },
  };
  let cliente = await tx.cliente.findUnique({ where: clave });
  if (cliente) return { cliente, nuevo: false };

  if (!datos.nombre) throw new ErrorNegocio(400, 'cliente.nombre es obligatorio para un cliente nuevo');
  const { count } = await tx.cliente.createMany({ data: [{ empresaId, ...datos }], skipDuplicates: true });
  cliente = await tx.cliente.findUnique({ where: clave });
  return { cliente, nuevo: count === 1 };
}

// Crea la fila del caso. Nace SIEMPRE en estado Nuevo y con propietario «Sistema»: asignar un técnico llega
// con el cambio de propietario. empresaId y usuarioId vienen del token.
async function insertarCaso(tx, { empresaId, usuarioId, origen, cotizacionId, cliente, sede, diagnostico, serial }) {
  const usuario = await tx.usuario.findFirst({ where: { id: usuarioId, empresaId }, select: { nombre: true } });
  const numero = await siguienteNumero(tx, empresaId); // lo más tarde posible: la fila del contador queda bloqueada
  return tx.caso.create({
    data: {
      empresaId, numero, origen,
      cotizacionId: cotizacionId ?? null,
      clienteId: cliente.id,
      sedeId: sede.id,
      sedeNombre: sede.nombre,
      sedeDireccion: sede.direccion,
      sedeDepartamento: sede.departamento,
      sedeCiudad: sede.ciudad,
      diagnostico: diagnostico ?? null,
      serial: serial ?? null,
      creadoPorId: usuarioId,
      creadoPorNombre: usuario?.nombre ?? 'Usuario desconocido',
    },
    include: INCLUIR,
  });
}

// Correo al cliente: equipo recibido, con el número de caso y el enlace de consulta. El token solo viaja
// aquí. Si el cliente no tiene correo, no se envía nada y no hay otro mecanismo. Si el correo
// falla, el caso ya existe y no se revierte. Devuelve 'ENVIADO', 'SIN_CORREO' o 'FALLIDO'.
async function avisarAlCliente(caso, tokenPublico) {
  const para = caso.cliente.correo;
  if (!para) return 'SIN_CORREO';

  try {
    const empresa = await nombreDeEmpresa(caso.empresaId);
    await enviarCorreo({
      para,
      asunto: `Equipo recibido · Caso ${codigoCaso(caso.numero)}`,
      texto: [
        empresa,
        '',
        'Su equipo fue recibido y está en proceso de reparación.',
        `Número de caso: ${codigoCaso(caso.numero)}`,
        '',
        'Consulte el estado de su caso en el siguiente enlace:',
        `${process.env.FRONTEND_URL}/consulta/${tokenPublico}`,
      ].join('\n'),
    });
    return 'ENVIADO';
  } catch (error) {
    console.error('No se pudo enviar el aviso al cliente:', error.message);
    return 'FALLIDO';
  }
}

// Respuesta de la creación: el detalle (sin token) más lo que la pantalla necesita saber
async function responderCreacion(caso, rol, extra) {
  // El token se lee APARTE y solo para el correo: nunca forma parte de la respuesta
  const { tokenPublico } = await prisma.caso.findUnique({ where: { id: caso.id }, select: { tokenPublico: true } });
  const avisoCliente = await avisarAlCliente(caso, tokenPublico);
  return { ...aDetalle(caso, rol), ...extra, avisoCliente };
}

// Ya existe un caso activo para la cotización: el mensaje nombra el caso, para poder ir a él
async function conflictoDeCotizacion(client, empresaId, cotizacionId) {
  const existente = await client.caso.findFirst({
    where: { empresaId, cotizacionId, estado: { not: 'CANCELADO' } },
    select: { numero: true },
  });
  return existente
    ? new ErrorNegocio(409, `Ya existe un caso activo para esta cotización (número ${codigoCaso(existente.numero)}). Solo se puede crear otro si ese caso se cancela`)
    : null;
}

// crea un caso desde una cotización (cualquiera: la aceptación es verbal y no se registra).
// El caso toma el cliente y el diagnóstico de la cotización, y su sede con la MISMA fotografía.
export async function crearCasoDesdeCotizacion({ empresaId, usuarioId, rol }, { cotizacionId, sedeId, serial }) {
  let caso;
  try {
    caso = await prisma.$transaction(async (tx) => {
      const cotizacion = await tx.cotizacion.findFirst({ where: { id: cotizacionId, empresaId } });
      if (!cotizacion) throw new ErrorNegocio(404, 'Cotización no encontrada');

      // A lo sumo un caso no cancelado por cotización (un caso cerrado también cuenta)
      const conflicto = await conflictoDeCotizacion(tx, empresaId, cotizacionId);
      if (conflicto) throw conflicto;

      // La sede: la de la cotización, con su fotografía (aunque la sede se haya renombrado o eliminado).
      // Una cotización anterior a las sedes no tiene: hay que elegir una sede activa.
      let sede;
      if (cotizacion.sedeId !== null) {
        sede = {
          id: cotizacion.sedeId, nombre: cotizacion.sedeNombre, direccion: cotizacion.sedeDireccion,
          departamento: cotizacion.sedeDepartamento, ciudad: cotizacion.sedeCiudad,
        };
      } else {
        if (!sedeId) throw new ErrorNegocio(400, 'sedeId es obligatorio: la cotización es anterior a las sedes y no tiene una');
        sede = await sedeActiva(tx, empresaId, sedeId);
      }

      const cliente = await tx.cliente.findFirst({ where: { id: cotizacion.clienteId, empresaId } });
      if (!cliente) throw new ErrorNegocio(404, 'Cliente no encontrado');

      return insertarCaso(tx, {
        empresaId, usuarioId, origen: 'COTIZACION', cotizacionId, cliente, sede,
        diagnostico: cotizacion.diagnostico, serial,
      });
    });
  } catch (error) {
    // Dos creaciones simultáneas desde la misma cotización: el índice único parcial dejó pasar solo a una
    if (error.code === 'P2002') {
      const conflicto = await conflictoDeCotizacion(prisma, empresaId, cotizacionId);
      if (conflicto) throw conflicto;
    }
    throw error;
  }
  return responderCreacion(caso, rol, { clienteNuevo: false });
}

// crea un caso SIN cotización.
export async function crearCaso({ empresaId, usuarioId, rol }, { cliente: datosCliente, sedeId, diagnostico, serial }) {
  const { caso, clienteNuevo } = await prisma.$transaction(async (tx) => {
    const sede = await sedeActiva(tx, empresaId, sedeId);
    const { cliente, nuevo } = await obtenerOCrearCliente(tx, empresaId, datosCliente);
    const creado = await insertarCaso(tx, {
      empresaId, usuarioId, origen: 'PLATAFORMA', cotizacionId: null, cliente, sede, diagnostico, serial,
    });
    return { caso: creado, clienteNuevo: nuevo };
  });
  return responderCreacion(caso, rol, { clienteNuevo });
}

// Opciones de los filtros de la bandeja. La necesitan los TRES roles; el Técnico no puede leer /sedes ni
// /usuarios. Solo devuelve nombres: ni documentos ni correos. Incluye las sedes y los usuarios ELIMINADOS que
// tengan casos, para poder filtrar los casos antiguos (se marcan como eliminados). empresaId viene del token.
export async function listarFiltros({ empresaId }) {
  const [sedes, usuarios] = await Promise.all([
    prisma.sede.findMany({
      where: { empresaId, OR: [{ activo: true }, { casos: { some: {} } }] },
      orderBy: [{ esPrincipal: 'desc' }, { nombre: 'asc' }, { id: 'asc' }],
      select: { id: true, nombre: true, ciudad: true, activo: true },
    }),
    prisma.usuario.findMany({
      where: { empresaId, OR: [{ activo: true }, { casosPropios: { some: {} } }] },
      orderBy: [{ nombre: 'asc' }, { id: 'asc' }],
      select: { id: true, nombre: true, activo: true },
    }),
  ]);

  return {
    sedes: sedes.map((s) => ({ id: s.id, nombre: s.nombre, ciudad: s.ciudad, eliminada: !s.activo })),
    propietarios: usuarios.map((u) => ({ id: u.id, nombre: u.nombre, eliminado: !u.activo })),
  };
}