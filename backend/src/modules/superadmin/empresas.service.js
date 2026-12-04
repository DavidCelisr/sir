import { prisma } from '../../lib/prisma.js';
import { ErrorNegocio } from '../../lib/errores.js';
import { normalizarDocumento } from '../../lib/documentos.js';
import { aFechaDB, deFechaDB, hoyBogota } from '../../lib/fechas.js';

const POR_PAGINA = 25;
const MSG_NO_ENCONTRADA = 'Empresa no encontrada';

// Estado del contrato según las fechas y el calendario de Bogotá. SOLO INFORMATIVO:
// el acceso de la empresa depende únicamente de su estado (activa o inactiva).
function estadoContrato(inicio, fin) {
  if (!inicio || !fin) return 'SIN_FECHAS';
  const hoy = hoyBogota();
  if (hoy < inicio) return 'POR_INICIAR';
  if (hoy > fin) return 'VENCIDO';
  return 'VIGENTE';
}

function aContrato(empresa) {
  const inicio = deFechaDB(empresa.contratoInicio);
  const fin = deFechaDB(empresa.contratoFin);
  return { numero: empresa.numeroContrato, inicio, fin, estado: estadoContrato(inicio, fin) };
}

// La persona natural no tiene razón social: se muestra el nombre del titular
export function nombreDe(empresa) {
  const titular = empresa.responsable
    ? `${empresa.responsable.nombres} ${empresa.responsable.apellidos}`.trim()
    : '';
  return empresa.razonSocial || titular || 'Sin nombre';
}

const documentoDe = (e) => ({
  tipo: e.tipoIdentificacion, numero: e.numeroIdentificacion, digitoVerificacion: e.digitoVerificacion,
});

// Un solo usuario principal (Administrador) por empresa; null mientras no lo haya creado.
const INCLUIR_PRINCIPAL = {
  where: { rol: 'ADMINISTRADOR' },
  select: { nombre: true, nombreUsuario: true, correo: true },
  take: 1,
};

// GET /empresas: todas las empresas, activas e inactivas, la de contrato más reciente primero
export async function listarEmpresas({ busqueda, estado, pagina }) {
  const condiciones = [];
  if (estado) condiciones.push({ estado });

  if (busqueda) {
    const alternativas = [];
    // Nombre: cada palabra debe aparecer en la razón social o en los nombres/apellidos del responsable
    const palabras = busqueda.split(/\s+/).filter(Boolean);
    alternativas.push({
      AND: palabras.map((p) => ({
        OR: [
          { razonSocial: { contains: p, mode: 'insensitive' } },
          { responsable: { is: { nombres: { contains: p, mode: 'insensitive' } } } },
          { responsable: { is: { apellidos: { contains: p, mode: 'insensitive' } } } },
        ],
      })),
    });
    // Documento: se busca normalizado (sin puntos, espacios ni guiones) y solo si trae algún dígito
    const documento = normalizarDocumento(busqueda);
    if (/\d/.test(documento)) alternativas.push({ numeroIdentificacion: { contains: documento } });
    // Número de contrato: coincidencia exacta
    if (/^\d{1,9}$/.test(busqueda)) alternativas.push({ numeroContrato: Number(busqueda) });
    condiciones.push({ OR: alternativas });
  }
  const where = condiciones.length > 0 ? { AND: condiciones } : {};

  const [total, empresas] = await Promise.all([
    prisma.empresa.count({ where }),
    prisma.empresa.findMany({
      where,
      orderBy: { numeroContrato: 'desc' },
      skip: (pagina - 1) * POR_PAGINA,
      take: POR_PAGINA,
      select: {
        id: true, numeroContrato: true, tipoAfiliacion: true, tipoIdentificacion: true,
        numeroIdentificacion: true, digitoVerificacion: true, razonSocial: true, ciudad: true, estado: true,
        responsable: { select: { nombres: true, apellidos: true } },
        usuarios: INCLUIR_PRINCIPAL,
      },
    }),
  ]);

  return {
    empresas: empresas.map((e) => ({
      id: e.id,
      numeroContrato: e.numeroContrato,
      nombre: nombreDe(e),
      documento: documentoDe(e),
      tipoAfiliacion: e.tipoAfiliacion,
      ciudad: e.ciudad,
      estado: e.estado,
      usuarioPrincipal: e.usuarios[0] ? { nombre: e.usuarios[0].nombre, nombreUsuario: e.usuarios[0].nombreUsuario } : null,
    })),
    total, pagina, porPagina: POR_PAGINA, totalPaginas: Math.max(1, Math.ceil(total / POR_PAGINA)),
  };
}

// GET /empresas/:id: datos administrativos. Nunca casos, clientes, facturas ni usuarios internos.
export async function obtenerEmpresa(id) {
  const e = await prisma.empresa.findUnique({
    where: { id },
    select: {
      id: true, numeroContrato: true, contratoInicio: true, contratoFin: true, tipoAfiliacion: true,
      tipoIdentificacion: true, numeroIdentificacion: true, digitoVerificacion: true, razonSocial: true,
      departamento: true, ciudad: true, estado: true, creadaEn: true,
      responsable: {
        select: { nombres: true, apellidos: true, tipoDocumento: true, numeroDocumento: true, correo: true },
      },
      usuarios: INCLUIR_PRINCIPAL,
    },
  });
  if (!e) throw new ErrorNegocio(404, MSG_NO_ENCONTRADA);

  return {
    id: e.id,
    nombre: nombreDe(e),
    tipoAfiliacion: e.tipoAfiliacion,
    documento: documentoDe(e),
    departamento: e.departamento,
    ciudad: e.ciudad,
    estado: e.estado,
    creadaEn: e.creadaEn,
    contrato: aContrato(e),
    // Quien se registró (datos del formulario de registro)
    responsable: e.responsable,
    // La cuenta que la empresa crea después, desde /portal; null mientras no exista
    usuarioPrincipal: e.usuarios[0] ?? null,
  };
}

// PATCH /empresas/:id/estado: activar o inactivar. No borra ni modifica nada más: la información, los
// usuarios y el historial se conservan. soloEmpresa y el login ya rechazan a una empresa inactiva.
export async function cambiarEstado(id, estado) {
  // Un solo UPDATE condicional: si ya estaba en ese estado no cuenta ninguna fila
  const { count } = await prisma.empresa.updateMany({ where: { id, estado: { not: estado } }, data: { estado } });
  if (count === 0) {
    const existe = await prisma.empresa.findUnique({ where: { id }, select: { id: true } });
    if (!existe) throw new ErrorNegocio(404, MSG_NO_ENCONTRADA);
    throw new ErrorNegocio(409, `La empresa ya está ${estado === 'ACTIVA' ? 'activa' : 'inactiva'}`);
  }
  return { id, estado };
}

// PATCH /empresas/:id/contrato: registrar, corregir o quitar las fechas del contrato
export async function cambiarContrato(id, { inicio, fin }) {
  try {
    const e = await prisma.empresa.update({
      where: { id },
      data: {
        contratoInicio: inicio ? aFechaDB(inicio) : null,
        contratoFin: fin ? aFechaDB(fin) : null,
      },
      select: { numeroContrato: true, contratoInicio: true, contratoFin: true },
    });
    return aContrato(e);
  } catch (error) {
    if (error.code === 'P2025') throw new ErrorNegocio(404, MSG_NO_ENCONTRADA);
    throw error;
  }
}