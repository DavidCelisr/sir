import { prisma } from '../../lib/prisma.js';
import { ErrorNegocio } from '../../lib/errores.js';
import { enviarCorreo } from '../../lib/correo.js';
import { nombreDeEmpresa } from '../../lib/empresa.js';
import { ESTADOS_TERMINALES, codigoCaso } from '../../lib/casos.js';
import { codigoFactura } from '../../lib/facturas.js';

const MAX_NOTAS = 200; // entradas por tipo y caso
const GESTORES = ['ADMINISTRADOR', 'TECNICO_LIDER'];

const aNota = (n) => ({ id: n.id, texto: n.texto, autor: n.autorNombre, fecha: n.creadoEn });

// Bloquea el caso (SELECT … FOR UPDATE) y lo lee, DENTRO de la transacción: cambiar el estado, cancelar, certificar o
// cambiar el propietario sobre el mismo caso quedan en fila. Un caso de otra empresa responde 404, no 403. Un caso
// terminado (Cerrado o Cancelado) no se modifica.
async function casoAbierto(tx, empresaId, id) {
  await tx.$queryRaw`SELECT "id" FROM "Caso" WHERE "id" = ${id} AND "empresaId" = ${empresaId} FOR UPDATE`;
  const caso = await tx.caso.findFirst({ where: { id, empresaId }, include: { cliente: { select: { correo: true } } } });
  if (!caso) throw new ErrorNegocio(404, 'Caso no encontrado');
  if (ESTADOS_TERMINALES.includes(caso.estado)) {
    throw new ErrorNegocio(409, 'Un caso cerrado o cancelado no se puede modificar');
  }
  return caso;
}

// Nombre de quien actúa, de ESTE momento
async function nombreDe(tx, empresaId, usuarioId) {
  const u = await tx.usuario.findFirst({ where: { id: usuarioId, empresaId }, select: { nombre: true } });
  return u?.nombre ?? 'Usuario desconocido';
}

// ---------- Lectura ----------

// Lo que la pantalla necesita para la gestión del caso: la certificación, «Lo realizado», las notas de
// certificación y lo que ESTE usuario puede hacer, calculado aquí para que la pantalla no tenga que adivinarlo.
export async function obtenerGestion({ empresaId, usuarioId, rol }, id) {
  const caso = await prisma.caso.findFirst({ where: { id, empresaId } });
  if (!caso) throw new ErrorNegocio(404, 'Caso no encontrado');

  const notas = await prisma.notaCaso.findMany({
    where: { casoId: id, empresaId },
    orderBy: [{ creadoEn: 'desc' }, { id: 'desc' }],
  });

  const abierto = !ESTADOS_TERMINALES.includes(caso.estado);
  const esGestor = GESTORES.includes(rol);
  const esPropietario = caso.propietarioId === usuarioId;

  // Solo el Administrador ve la factura de un caso cerrado: el módulo financiero es suyo
  const factura = rol === 'ADMINISTRADOR' && caso.estado === 'CERRADO'
    ? await prisma.factura.findFirst({ where: { casoId: id, empresaId }, select: { id: true, numero: true } })
    : null;

  return {
    certificacion: { certificado: caso.certificado, fecha: caso.certificadoEn, por: caso.certificadoPorNombre },
    factura: factura ? { id: factura.id, codigo: codigoFactura(factura.numero) } : null,
    realizado: notas.filter((n) => n.tipo === 'REALIZADO').map(aNota),
    notasCertificacion: notas.filter((n) => n.tipo === 'CERTIFICACION').map(aNota),
    permisos: {
      editar: abierto, // diagnóstico, serial y «Lo realizado»: los tres roles
      cambiarEstado: abierto, // los tres roles
      cancelar: abierto, // los tres roles
      certificar: abierto && esGestor && esPropietario, // solo el Administrador o Líder que es el propietario
      notasCertificacion: abierto, // los tres roles
      editarCliente: abierto && esGestor, // el Administrador y el Líder, con PATCH /api/portal/clientes/:id
      cerrar: abierto && esPropietario && (rol !== 'TECNICO' || caso.certificado), // el propietario; el Técnico, con certificación
      servicios: abierto && (esGestor || (rol === 'TECNICO' && esPropietario)), // agregar y quitar servicios
    },
  };
}

// ---------- Estado ----------

// Cambio MANUAL de estado: sin secuencia obligatoria y sin transiciones automáticas. «Cerrado» y «Cancelado» no
// se alcanzan por aquí. No notifica al cliente. Deja una entrada en el Feed con el estado anterior y el
// estado nuevo. Escalar son dos pasos manuales: este cambio de estado y el cambio de propietario.
export async function cambiarEstado({ empresaId, usuarioId }, id, { estado }) {
  return prisma.$transaction(async (tx) => {
    const caso = await casoAbierto(tx, empresaId, id);
    if (caso.estado === estado) throw new ErrorNegocio(409, 'El caso ya está en ese estado');

    await tx.caso.update({ where: { id }, data: { estado } });
    await tx.eventoCaso.create({
      data: {
        empresaId, casoId: id, tipo: 'CAMBIO_ESTADO',
        estadoCaso: caso.estado, // el estado ANTES del cambio
        estadoNuevo: estado,
        actorId: usuarioId, actorNombre: await nombreDe(tx, empresaId, usuarioId),
      },
    });
    return { estado };
  });
}

// ---------- Detalles ----------

// Diagnóstico y serial: gana la última escritura (pendiente: aviso de edición simultánea). Un caso creado sin
// cotización no puede quedarse sin serial (también lo garantiza un CHECK de PostgreSQL).
export async function actualizarDetalles({ empresaId }, id, { diagnostico, serial }) {
  return prisma.$transaction(async (tx) => {
    const caso = await casoAbierto(tx, empresaId, id);
    if (caso.origen === 'PLATAFORMA' && serial === null) {
      throw new ErrorNegocio(400, 'El serial es obligatorio en un caso creado sin cotización');
    }
    await tx.caso.update({ where: { id }, data: { diagnostico, serial } });
    return { diagnostico, serial };
  });
}

// ---------- «Lo realizado» y notas de certificación ----------

// Agrega una entrada con su autor y su fecha. No se edita ni se elimina. Quién puede agregar cada tipo lo decide la
// ruta: «Lo realizado» los tres roles; las notas de certificación, el Administrador y el Líder.
export async function agregarNota({ empresaId, usuarioId }, id, tipo, { texto }) {
  return prisma.$transaction(async (tx) => {
    await casoAbierto(tx, empresaId, id);

    const cantidad = await tx.notaCaso.count({ where: { casoId: id, empresaId, tipo } });
    if (cantidad >= MAX_NOTAS) throw new ErrorNegocio(409, `Un caso admite hasta ${MAX_NOTAS} entradas de este tipo`);

    const nota = await tx.notaCaso.create({
      data: { empresaId, casoId: id, tipo, texto, autorId: usuarioId, autorNombre: await nombreDe(tx, empresaId, usuarioId) },
    });
    return aNota(nota);
  });
}

// ---------- Certificación ----------

// La casilla pertenece al CASO, no al propietario: se conserva si el caso se reasigna. Solo la cambia el
// Administrador o Líder que es el propietario ACTUAL (la ruta exige el rol; aquí se comprueba la propiedad con el
// caso bloqueado). Se guarda quién y cuándo.
export async function cambiarCertificacion({ empresaId, usuarioId }, id, { certificado }) {
  return prisma.$transaction(async (tx) => {
    const caso = await casoAbierto(tx, empresaId, id);
    if (caso.propietarioId !== usuarioId) {
      throw new ErrorNegocio(403, 'Solo el Administrador o el Técnico Líder que es propietario del caso puede cambiar la certificación');
    }
    if (caso.certificado !== certificado) {
      await tx.caso.update({
        where: { id },
        data: certificado
          ? { certificado: true, certificadoEn: new Date(), certificadoPorNombre: await nombreDe(tx, empresaId, usuarioId) }
          : { certificado: false, certificadoEn: null, certificadoPorNombre: null },
      });
    }
    const actual = await tx.caso.findUnique({ where: { id } });
    return { certificado: actual.certificado, fecha: actual.certificadoEn, por: actual.certificadoPorNombre };
  });
}

// ---------- Cancelación ----------

// Cualquier usuario cancela desde cualquier estado ABIERTO, con motivo. El Feed guarda el estado PREVIO. Un caso
// cancelado no se reabre (lo garantiza un disparador). Al cancelar no hay factura ni descuento de inventario. El
// correo (opcional) dice solo que el proceso fue cancelado; sale DESPUÉS de confirmar y, si falla, el caso queda
// cancelado igual.
export async function cancelarCaso({ empresaId, usuarioId }, id, { motivo, notificarCliente }) {
  const { caso, actorNombre } = await prisma.$transaction(async (tx) => {
    const previo = await casoAbierto(tx, empresaId, id);
    const nombre = await nombreDe(tx, empresaId, usuarioId);

    await tx.caso.update({ where: { id }, data: { estado: 'CANCELADO' } });
    await tx.eventoCaso.create({
      data: {
        empresaId, casoId: id, tipo: 'CANCELACION',
        estadoCaso: previo.estado, // el estado que tenía el caso ANTES de cancelarlo
        motivo, actorId: usuarioId, actorNombre: nombre,
      },
    });
    return { caso: previo, actorNombre: nombre };
  });

  let avisoCliente = 'NO_SOLICITADO';
  if (notificarCliente) {
    const para = caso.cliente.correo;
    if (!para) {
      avisoCliente = 'SIN_CORREO';
    } else {
      try {
        const empresa = await nombreDeEmpresa(empresaId);
        await enviarCorreo({
          para,
          asunto: `Proceso cancelado · Caso ${codigoCaso(caso.numero)}`,
          texto: [
            empresa,
            '',
            `El proceso del caso ${codigoCaso(caso.numero)} fue cancelado.`,
            'Puede pasar por su equipo.',
          ].join('\n'),
        });
        avisoCliente = 'ENVIADO';
      } catch (error) {
        console.error('No se pudo enviar el aviso de cancelación:', error.message);
        avisoCliente = 'FALLIDO';
      }
    }
  }

  return { estado: 'CANCELADO', cancelado_por: actorNombre, avisoCliente };
}