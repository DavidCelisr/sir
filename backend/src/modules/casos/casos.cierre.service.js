import prismaClient from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { ErrorNegocio } from '../../lib/errores.js';
import { enviarCorreo } from '../../lib/correo.js';
import { nombreDeEmpresa } from '../../lib/empresa.js';
import { ESTADOS_TERMINALES, codigoCaso } from '../../lib/casos.js';
import { codigoFactura, MAX_NUMERO_FACTURA } from '../../lib/facturas.js';
import { pesos } from '../../lib/dinero.js';
import { casoAbierto, nombreDe } from './casos.bloqueo.js';

const { Prisma } = prismaClient;
const { Decimal } = Prisma;

// IVA automático según el tipo de afiliación (RN-26, D-47): jurídica 19 %, natural 0 %. Sin pantalla de configuración.
const porcentajeIva = (tipoAfiliacion) => new Decimal(tipoAfiliacion === 'PERSONA_JURIDICA' ? 19 : 0);

// Quién puede cerrar: SOLO el propietario actual. Un Técnico necesita la certificación; el
// Administrador y el Técnico Líder propietarios cierran directamente, sin escalar ni certificar.
// Devuelve null si puede, o { estado, mensaje }.
function reglaDelCierre(caso, usuarioId, rol) {
  if (caso.propietarioId === null) return { estado: 403, mensaje: 'El caso no tiene propietario: asígnelo a alguien antes de cerrarlo' };
  if (caso.propietarioId !== usuarioId) return { estado: 403, mensaje: 'Solo el propietario actual del caso puede cerrarlo' };
  if (rol === 'TECNICO' && !caso.certificado) {
    return { estado: 409, mensaje: 'Un Técnico solo puede cerrar el caso cuando está certificado. Escálelo para que el Administrador o el Técnico Líder lo certifique' };
  }
  return null;
}

// Arma lo que se cobra: materiales y servicios del caso, con subtotal, IVA y total, y las existencias que faltarían.
// 'db' es el cliente de Prisma o el de una transacción (en el cierre las piezas ya están bloqueadas).
async function armar(db, empresaId, casoId) {
  const materiales = await db.materialCaso.findMany({ where: { casoId, empresaId }, orderBy: [{ creadoEn: 'asc' }, { id: 'asc' }] });
  const servicios = await db.servicioCaso.findMany({ where: { casoId, empresaId }, orderBy: [{ creadoEn: 'asc' }, { id: 'asc' }] });
  const empresa = await db.empresa.findUnique({ where: { id: empresaId }, select: { tipoAfiliacion: true } });

  const lineas = [
    ...materiales.map((m) => ({
      tipo: 'PIEZA', piezaId: m.piezaId, codigo: m.codigo, descripcion: m.nombre,
      cantidad: m.cantidad, precioUnitario: m.precioUnitario, subtotal: m.subtotal,
    })),
    ...servicios.map((s) => ({
      tipo: s.tipo, piezaId: null, codigo: null, descripcion: s.descripcion,
      cantidad: 1, precioUnitario: s.valor, subtotal: s.valor,
    })),
  ];

  const subtotal = lineas.reduce((suma, l) => suma.plus(l.subtotal), new Decimal(0));
  const porcentaje = porcentajeIva(empresa.tipoAfiliacion);
  // Medio hacia arriba, igual que round() de PostgreSQL en el CHECK de la factura
  const iva = subtotal.times(porcentaje).dividedBy(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const total = subtotal.plus(iva);

  // Unidades que necesita cada pieza (puede haber varias líneas de la misma pieza a distinto precio)
  const necesarias = new Map();
  for (const m of materiales) necesarias.set(m.piezaId, (necesarias.get(m.piezaId) ?? 0) + m.cantidad);
  const ids = [...necesarias.keys()];
  const piezas = new Map(
    (ids.length > 0 ? await db.pieza.findMany({ where: { id: { in: ids }, empresaId }, select: { id: true, nombre: true, unidades: true } }) : [])
      .map((p) => [p.id, p]),
  );
  const faltantes = ids
    .filter((id) => (necesarias.get(id) ?? 0) > (piezas.get(id)?.unidades ?? 0))
    .map((id) => ({ pieza: piezas.get(id)?.nombre ?? `pieza ${id}`, necesita: necesarias.get(id), hay: piezas.get(id)?.unidades ?? 0 }));

  return { lineas, subtotal, porcentaje, iva, total, necesarias, piezas, faltantes, tipoAfiliacion: empresa.tipoAfiliacion };
}

const aLinea = (l) => ({
  tipo: l.tipo, codigo: l.codigo, descripcion: l.descripcion, cantidad: l.cantidad,
  precioUnitario: l.precioUnitario.toString(), subtotal: l.subtotal.toString(),
});

// ---------- Resumen para el modal de confirmación ----------

// Lo que muestra el modal antes de cerrar: materiales, servicios, subtotal, IVA, total, advertencias de stock y
// los BLOQUEOS que hoy impedirían el cierre. Lo calcula el servidor. Lo leen los tres roles; cerrar es otra cosa.
export async function obtenerResumenCierre({ empresaId, usuarioId, rol }, id) {
  const caso = await prisma.caso.findFirst({ where: { id, empresaId } });
  if (!caso) throw new ErrorNegocio(404, 'Caso no encontrado');

  if (ESTADOS_TERMINALES.includes(caso.estado)) {
    return {
      puedeCerrar: false, bloqueos: ['Un caso cerrado o cancelado no se puede cerrar'], lineas: [],
      subtotal: '0', ivaPorcentaje: '0', iva: '0', total: '0', faltantes: [],
    };
  }

  const c = await armar(prisma, empresaId, id);
  const bloqueos = [];
  const regla = reglaDelCierre(caso, usuarioId, rol);
  if (regla) bloqueos.push(regla.mensaje);
  if (c.lineas.length === 0) bloqueos.push('El caso necesita al menos un material o un servicio: no se emite una factura en cero');
  for (const f of c.faltantes) bloqueos.push(`Existencias insuficientes de «${f.pieza}»: el caso necesita ${f.necesita} y hay ${f.hay}`);

  return {
    puedeCerrar: bloqueos.length === 0,
    bloqueos,
    lineas: c.lineas.map(aLinea),
    subtotal: c.subtotal.toString(),
    ivaPorcentaje: c.porcentaje.toString(),
    iva: c.iva.toString(),
    total: c.total.toString(),
    faltantes: c.faltantes,
  };
}

// ---------- Cierre ----------

// Siguiente número de factura de la empresa: el UPDATE deja la fila del contador bloqueada hasta confirmar
async function siguienteNumeroFactura(tx, empresaId) {
  await tx.contadorFactura.createMany({ data: [{ empresaId }], skipDuplicates: true });
  await tx.contadorFactura.updateMany({ where: { empresaId }, data: { ultimo: { increment: 1 } } });
  const fila = await tx.contadorFactura.findUnique({ where: { empresaId } });
  if (fila.ultimo > MAX_NUMERO_FACTURA) throw new ErrorNegocio(409, 'La empresa alcanzó el límite de facturas');
  return fila.ultimo;
}

// Historial de la pieza: un movimiento CIERRE_CASO por pieza, con la variación con signo, las
// unidades antes y después, y el caso y la factura como texto de entonces. Es el ÚNICO lugar que lo escribe.
async function registrarDescuento(tx, { empresaId, piezaId, cantidad, unidadesAntes, casoNumero, facturaNumero, usuarioId, usuarioNombre }) {
  await tx.movimientoPieza.create({
    data: {
      empresaId, piezaId, tipo: 'CIERRE_CASO',
      cantidad: -cantidad,
      unidadesAntes, unidadesDespues: unidadesAntes - cantidad,
      casoNumero, facturaNumero,
      usuarioId, usuarioNombre, // el nombre de ENTONCES, como texto
    },
  });
}

// cierra el caso. UNA transacción: se bloquea el caso y, EN ORDEN DE ID, las piezas;
// se revalida el stock; se descuenta con su movimiento; se emite la factura; el caso pasa a Cerrado y el Feed lo
// registra. Si algo falla, NO cambia nada (stock insuficiente: se rechaza completo y la lista dice cuáles). El
// correo sale DESPUÉS de confirmar y, si falla, el cierre no se revierte.
export async function cerrarCaso({ empresaId, usuarioId, rol }, id) {
  const hecho = await prisma.$transaction(async (tx) => {
    const caso = await casoAbierto(tx, empresaId, id); // bloquea el caso; 404 si es de otra empresa; 409 si ya terminó

    const regla = reglaDelCierre(caso, usuarioId, rol);
    if (regla) throw new ErrorNegocio(regla.estado, regla.mensaje);

    // Se bloquean las piezas de los materiales, en orden de id
    const ids = [...new Set((await tx.materialCaso.findMany({ where: { casoId: id, empresaId }, select: { piezaId: true } })).map((m) => m.piezaId))]
      .sort((a, b) => a - b);
    if (ids.length > 0) {
      await tx.$queryRaw`SELECT "id" FROM "Pieza" WHERE "empresaId" = ${empresaId} AND "id" IN (${Prisma.join(ids)}) ORDER BY "id" FOR UPDATE`;
    }

    // Ya bloqueado todo, se calcula (las existencias son las definitivas)
    const c = await armar(tx, empresaId, id);
    if (c.lineas.length === 0) {
      throw new ErrorNegocio(409, 'El caso necesita al menos un material o un servicio para cerrarse: no se emite una factura en cero');
    }
    if (c.faltantes.length > 0) {
      const detalle = c.faltantes.map((f) => `«${f.pieza}» (necesita ${f.necesita}, hay ${f.hay})`).join('; ');
      throw new ErrorNegocio(409, `No se cerró el caso. Existencias insuficientes: ${detalle}. Ajuste los materiales o registre las unidades en el inventario`);
    }

    const actorNombre = await nombreDe(tx, empresaId, usuarioId);
    const numero = await siguienteNumeroFactura(tx, empresaId);

    // Descuento definitivo, pieza por pieza (en orden). La condición «unidades >= cantidad» es la segunda garantía
    // después del bloqueo; el CHECK es la tercera: nunca quedan existencias negativas.
    for (const [piezaId, cantidad] of [...c.necesarias.entries()].sort((a, b) => a[0] - b[0])) {
      const { count } = await tx.pieza.updateMany({
        where: { id: piezaId, empresaId, unidades: { gte: cantidad } },
        data: { unidades: { decrement: cantidad } },
      });
      if (count !== 1) throw new ErrorNegocio(409, 'Las existencias cambiaron durante el cierre. Intente de nuevo');
      await registrarDescuento(tx, {
        empresaId, piezaId, cantidad, unidadesAntes: c.piezas.get(piezaId).unidades,
        casoNumero: caso.numero, facturaNumero: numero,
        usuarioId, usuarioNombre: actorNombre,
      });
    }

    // La factura: una FOTOGRAFÍA de empresa, cliente, sede y líneas (inmutable)
    const cliente = await tx.cliente.findFirst({ where: { id: caso.clienteId, empresaId } });
    if (!cliente) throw new ErrorNegocio(404, 'Cliente no encontrado');
    const empresaNombre = await nombreDeEmpresa(empresaId);
    const idEmpresa = await tx.empresa.findUnique({
      where: { id: empresaId },
      select: { tipoIdentificacion: true, numeroIdentificacion: true, digitoVerificacion: true },
    });

    const factura = await tx.factura.create({
      data: {
        empresaId, numero, casoId: id, casoNumero: caso.numero,
        empresaNombre, empresaTipoAfiliacion: c.tipoAfiliacion,
        empresaTipoIdentificacion: idEmpresa.tipoIdentificacion,
        empresaNumeroIdentificacion: idEmpresa.numeroIdentificacion,
        empresaDigitoVerificacion: idEmpresa.digitoVerificacion,
        clienteId: cliente.id, clienteTipoDocumento: cliente.tipoDocumento, clienteNumeroDocumento: cliente.numeroDocumento,
        clienteNombre: cliente.nombre, clienteCorreo: cliente.correo, clienteTelefono: cliente.telefono,
        clienteDepartamento: cliente.departamento, clienteCiudad: cliente.ciudad, clienteDireccion: cliente.direccion,
        sedeNombre: caso.sedeNombre, sedeDireccion: caso.sedeDireccion,
        sedeDepartamento: caso.sedeDepartamento, sedeCiudad: caso.sedeCiudad,
        subtotal: c.subtotal, ivaPorcentaje: c.porcentaje, iva: c.iva, total: c.total,
        emitidaPorId: usuarioId, emitidaPorNombre: actorNombre,
        lineas: {
          create: c.lineas.map((l, i) => ({
            orden: i + 1, tipo: l.tipo, piezaId: l.piezaId, codigo: l.codigo, descripcion: l.descripcion,
            cantidad: l.cantidad, precioUnitario: l.precioUnitario, subtotal: l.subtotal,
          })),
        },
      },
    });

    // El caso pasa a Cerrado y el Feed lo registra como cualquier cambio de estado
    await tx.caso.update({ where: { id }, data: { estado: 'CERRADO' } });
    await tx.eventoCaso.create({
      data: {
        empresaId, casoId: id, tipo: 'CAMBIO_ESTADO',
        estadoCaso: caso.estado, estadoNuevo: 'CERRADO',
        actorId: usuarioId, actorNombre,
      },
    });

    return { caso, cliente, factura, lineas: c.lineas, empresaNombre };
  });

  const avisoCliente = await avisarCierre(hecho);
  return {
    estado: 'CERRADO',
    factura: {
      id: hecho.factura.id,
      codigo: codigoFactura(hecho.factura.numero),
      subtotal: hecho.factura.subtotal.toString(),
      ivaPorcentaje: hecho.factura.ivaPorcentaje.toString(),
      iva: hecho.factura.iva.toString(),
      total: hecho.factura.total.toString(),
    },
    avisoCliente,
  };
}

// Correo al cliente:servicio terminado, listo para recoger, con el detalle de la factura. Sin correo no se
// envía nada. Si falla, se registra en el log y el cierre NO se revierte. Devuelve 'ENVIADO', 'SIN_CORREO' o 'FALLIDO'.
async function avisarCierre({ caso, cliente, factura, lineas, empresaNombre }) {
  if (!cliente.correo) return 'SIN_CORREO';
  try {
    const detalle = lineas.map((l) => (
      l.tipo === 'PIEZA'
        ? `- ${l.descripcion} (${l.cantidad} × ${pesos(l.precioUnitario)}): ${pesos(l.subtotal)}`
        : `- ${l.descripcion}: ${pesos(l.subtotal)}`
    ));
    await enviarCorreo({
      para: cliente.correo,
      asunto: `Servicio terminado · Caso ${codigoCaso(caso.numero)}`,
      texto: [
        empresaNombre,
        '',
        'La reparación de su equipo ha finalizado y está listo para recoger en el taller.',
        `Caso: ${codigoCaso(caso.numero)}`,
        `Factura: ${codigoFactura(factura.numero)}`,
        '',
        'Detalle:',
        ...detalle,
        '',
        `Subtotal: ${pesos(factura.subtotal.toString())}`,
        `IVA (${factura.ivaPorcentaje.toString()} %): ${pesos(factura.iva.toString())}`,
        `Total: ${pesos(factura.total.toString())}`,
        '',
        'Puede pasar por el taller a pagar y recoger su equipo.',
      ].join('\n'),
    });
    return 'ENVIADO';
  } catch (error) {
    console.error('No se pudo enviar el aviso de cierre al cliente:', error.message);
    return 'FALLIDO';
  }
}