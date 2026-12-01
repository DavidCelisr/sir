import prismaClient from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { ErrorNegocio } from '../../lib/errores.js';
import { enviarCorreo } from '../../lib/correo.js';
import { normalizarDocumento } from '../../lib/documentos.js';
import { nombreDeEmpresa } from '../../lib/empresa.js';
import { ESTADOS_TERMINALES, MAX_NUMERO_CASO, codigoCaso } from '../../lib/casos.js';
import { codigoCotizacion } from '../cotizaciones/cotizaciones.texto.js';
import { POR_PAGINA } from './casos.validacion.js';
import { copiarServiciosDeCotizacion } from './casos.servicios.service.js';

const { Prisma } = prismaClient;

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

// Una fila de la bandeja. 'fecha' es la FECHA Y HORA DE APERTURA: cuando el caso se registró por primera
// vez. El token público NUNCA se devuelve.
const aResumen = (c) => ({
  id: c.id,
  numero: c.numero,
  codigo: codigoCaso(c.numero),
  estado: c.estado,
  origen: c.origen,
  sede: `${c.sedeNombre} · ${c.sedeCiudad}`, // la sede de la fotografía del caso
  contacto: c.cliente.nombre,
  diagnostico: resumir(c.diagnostico),
  fecha: c.creadoEn,
  propietarioId: c.propietarioId,
  propietario: c.propietario?.nombre ?? 'Sistema', // sin usuario = propietario base «Sistema»
});

// Detalle de un caso. Los datos del cliente son los ACTUALES.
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

// La fecha del filtro es un DÍA de Colombia (UTC-5, sin horario de verano): de las 00:00 a las 24:00 de ese día.
const inicioDelDia = (iso) => new Date(`${iso}T00:00:00-05:00`);
const DIA_MS = 24 * 60 * 60 * 1000;

// Bandeja de casos. Los TRES roles ven TODOS los casos de la empresa. La vista «mis» muestra solo
// los casos ABIERTOS cuyo propietario es quien consulta. empresaId y usuarioId vienen del token.
export async function listarCasos(
  { empresaId, usuarioId },
  { busqueda, pagina, vista, estado, sedeId, propietario, fecha },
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
  if (fecha) {
    // Casos cuya fecha y hora de apertura cae en ese día
    condiciones.push({ creadoEn: { gte: inicioDelDia(fecha), lt: new Date(inicioDelDia(fecha).getTime() + DIA_MS) } });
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

// Feed del caso: historial completo de cambios de propietario (y, más adelante, de la cancelación), lo más
// reciente primero. Los nombres son los DE ENTONCES, guardados como texto, y cada entrada trae el estado que tenía
// el caso en ese momento. Lo leen los tres roles.
export async function listarFeed({ empresaId }, casoId) {
  const caso = await prisma.caso.findFirst({ where: { id: casoId, empresaId }, select: { id: true } });
  if (!caso) throw new ErrorNegocio(404, 'Caso no encontrado');

  const eventos = await prisma.eventoCaso.findMany({
    where: { casoId, empresaId },
    orderBy: [{ creadoEn: 'desc' }, { id: 'desc' }],
  });
  return {
    eventos: eventos.map((e) => ({
      id: e.id,
      tipo: e.tipo,
      estado: e.estadoCaso,
      estadoNuevo: e.estadoNuevo, // solo en los cambios de estado
      propietarioAnterior: e.propietarioAnteriorNombre,
      propietarioNuevo: e.propietarioNuevoNombre,
      motivo: e.motivo,
      usuario: e.actorNombre,
      fecha: e.creadoEn,
    })),
  };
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

// Un usuario ACTIVO de ESTA empresa (cualquier rol puede ser propietario). Si no existe, es de otra empresa
// o fue eliminado, no se puede elegir.
async function usuarioActivo(tx, empresaId, usuarioId) {
  const usuario = await tx.usuario.findFirst({ where: { id: usuarioId, empresaId, activo: true }, select: { id: true, nombre: true } });
  if (!usuario) throw new ErrorNegocio(409, 'El usuario elegido ya no está disponible (no existe o fue eliminado). Elija otro');
  return usuario;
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

// Crea la fila del caso. Nace SIEMPRE en estado Nuevo. 'propietario' es un usuario {id, nombre} o null («Sistema»):
// si hay propietario inicial, el Feed registra «de Sistema a X» en la misma transacción.
async function insertarCaso(tx, { empresaId, usuarioId, origen, cotizacionId, cliente, sede, diagnostico, serial, propietario }) {
  const usuario = await tx.usuario.findFirst({ where: { id: usuarioId, empresaId }, select: { nombre: true } });
  const actorNombre = usuario?.nombre ?? 'Usuario desconocido';
  const numero = await siguienteNumero(tx, empresaId); // lo más tarde posible: la fila del contador queda bloqueada

  const caso = await tx.caso.create({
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
      propietarioId: propietario?.id ?? null,
      creadoPorId: usuarioId,
      creadoPorNombre: actorNombre,
    },
    include: INCLUIR,
  });

  if (propietario) {
    await tx.eventoCaso.create({
      data: {
        empresaId, casoId: caso.id, tipo: 'CAMBIO_PROPIETARIO', estadoCaso: caso.estado,
        propietarioAnteriorId: null, propietarioAnteriorNombre: 'Sistema',
        propietarioNuevoId: propietario.id, propietarioNuevoNombre: propietario.nombre,
        actorId: usuarioId, actorNombre,
      },
    });
  }
  return caso;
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
// Nace SIEMPRE con propietario «Sistema»: se asigna después desde la bandeja.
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

      const creado = await insertarCaso(tx, {
        empresaId, usuarioId, origen: 'COTIZACION', cotizacionId, cliente, sede,
        diagnostico: cotizacion.diagnostico, serial, propietario: null,
      });
      // Los servicios de la cotización pasan al caso; las piezas no
      await copiarServiciosDeCotizacion(tx, {
        empresaId, casoId: creado.id, cotizacionId, usuarioId, actorNombre: creado.creadoPorNombre,
      });
      return creado;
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

// crea un caso SIN cotización. El cliente se obtiene o se crea como en las cotizaciones.
// El propietario inicial es OPCIONAL: sin él, el caso queda en «Sistema».
export async function crearCaso({ empresaId, usuarioId, rol }, { cliente: datosCliente, sedeId, diagnostico, serial, propietarioId }) {
  const { caso, clienteNuevo } = await prisma.$transaction(async (tx) => {
    const sede = await sedeActiva(tx, empresaId, sedeId);
    const propietario = propietarioId ? await usuarioActivo(tx, empresaId, propietarioId) : null;
    const { cliente, nuevo } = await obtenerOCrearCliente(tx, empresaId, datosCliente);
    const creado = await insertarCaso(tx, {
      empresaId, usuarioId, origen: 'PLATAFORMA', cotizacionId: null, cliente, sede, diagnostico, serial, propietario,
    });
    return { caso: creado, clienteNuevo: nuevo };
  });
  return responderCreacion(caso, rol, { clienteNuevo });
}

// ---------- Cambiar propietario ----------

const ESTADO_TERMINAL = { CERRADO: 'Cerrado', CANCELADO: 'Cancelado' };

// Cambia el propietario de uno o varios casos. Los tres roles pueden hacerlo, a cualquier
// usuario ACTIVO de la empresa o de vuelta a «Sistema» (propietarioId null). Es TODO O NADA: una sola transacción;
// si UN caso no cumple las condiciones, no cambia NINGUNO y el mensaje dice cuáles quitar de la selección.
// Cada caso deja su propia entrada en el Feed. empresaId y usuarioId vienen del token.
export async function cambiarPropietario({ empresaId, usuarioId }, { casoIds, propietarioId }) {
  return prisma.$transaction(async (tx) => {
    // 1. El nuevo propietario: «Sistema» (null) o un usuario activo de esta empresa
    const nuevo = propietarioId === null ? null : await usuarioActivo(tx, empresaId, propietarioId);

    // 2. Se bloquean los casos, ordenados por id: dos operaciones que se cruzan no se interbloquean, y la segunda
    //    ve el resultado de la primera. Así el "propietario anterior" del Feed es exacto y nadie puede cerrar un
    //    caso entre la validación y el cambio.
    await tx.$queryRaw`SELECT "id" FROM "Caso" WHERE "empresaId" = ${empresaId} AND "id" IN (${Prisma.join(casoIds)}) ORDER BY "id" FOR UPDATE`;

    // 3. Ya bloqueados, se leen. Un caso de otra empresa o inexistente responde igual: 404 sin detalles.
    const casos = await tx.caso.findMany({
      where: { id: { in: casoIds }, empresaId },
      include: { propietario: { select: { nombre: true } } },
      orderBy: { numero: 'asc' },
    });
    if (casos.length !== casoIds.length) throw new ErrorNegocio(404, 'Uno o más casos no existen');

    // 4. Condiciones: un caso terminado no cambia de propietario, y no se "reasigna" a quien ya lo tiene
    const problemas = [];
    for (const c of casos) {
      if (ESTADOS_TERMINALES.includes(c.estado)) {
        problemas.push(`${codigoCaso(c.numero)} (${ESTADO_TERMINAL[c.estado]}: un caso terminado no cambia de propietario)`);
      } else if (c.propietarioId === (nuevo?.id ?? null)) {
        problemas.push(`${codigoCaso(c.numero)} (ya tiene ese propietario)`);
      }
    }
    if (problemas.length > 0) {
      throw new ErrorNegocio(409, `No se cambió ningún caso. Quite de la selección: ${problemas.join('; ')}`);
    }

    // 5. Quién actúa, con su nombre de ESTE momento
    const actor = await tx.usuario.findFirst({ where: { id: usuarioId, empresaId }, select: { nombre: true } });
    const actorNombre = actor?.nombre ?? 'Usuario desconocido';

    // 6. El cambio y su entrada del Feed por caso
    const { count } = await tx.caso.updateMany({
      where: { id: { in: casoIds }, empresaId, estado: { notIn: ESTADOS_TERMINALES } },
      data: { propietarioId: nuevo?.id ?? null },
    });
    if (count !== casos.length) throw new ErrorNegocio(409, 'Los casos cambiaron durante la operación. Intente de nuevo'); // no debería pasar: están bloqueados

    await tx.eventoCaso.createMany({
      data: casos.map((c) => ({
        empresaId, casoId: c.id, tipo: 'CAMBIO_PROPIETARIO',
        estadoCaso: c.estado, // el estado que tenía el caso en este momento
        propietarioAnteriorId: c.propietarioId,
        propietarioAnteriorNombre: c.propietario?.nombre ?? 'Sistema',
        propietarioNuevoId: nuevo?.id ?? null,
        propietarioNuevoNombre: nuevo?.nombre ?? 'Sistema',
        actorId: usuarioId, actorNombre,
      })),
    });

    return { cambiados: casos.length, propietario: nuevo?.nombre ?? 'Sistema', casos: casos.map((c) => codigoCaso(c.numero)) };
  });
}

// ---------- Opciones de los filtros ----------

// Opciones de los filtros de la bandeja y del selector de propietario. La necesitan los TRES roles; el
// Técnico no puede leer /sedes ni /usuarios. Solo devuelve nombres: ni documentos ni correos. Incluye las sedes y los
// usuarios ELIMINADOS que tengan casos, para poder filtrar los casos antiguos (se marcan como eliminados).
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