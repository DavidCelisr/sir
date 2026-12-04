import { prisma } from '../../lib/prisma.js';
import { nombreDe } from './empresas.service.js';

const VIGENCIA_HORAS = 24; // expiración fija de 24 horas
const POR_PAGINA = 25;

function enlaceDe(token) {
  const urlBase = process.env.FRONTEND_URL;
  if (!urlBase) throw new Error('Falta FRONTEND_URL en el .env');
  return `${urlBase}/invitacion/${token}`;
}

export async function generarInvitacion() {
  const expiraEn = new Date(Date.now() + VIGENCIA_HORAS * 60 * 60 * 1000);
  const urlBase = process.env.FRONTEND_URL;
  if (!urlBase) throw new Error('Falta FRONTEND_URL en el .env');

  // El token (UUID) lo genera Prisma, según el esquema
  const invitacion = await prisma.invitacion.create({ data: { expiraEn } });

  return {
    id: invitacion.id,
    token: invitacion.token,
    enlace: enlaceDe(invitacion.token),
    creadaEn: invitacion.creadaEn,
    expiraEn: invitacion.expiraEn,
  };
}

// Vigente = sin usar y sin vencer; Usada = ya se completó un registro con ella; Vencida = sin usar y pasada su hora.
// Una invitación usada es «Usada» aunque ya haya pasado su hora de vencimiento.
function estadoDe(invitacion, ahora) {
  if (invitacion.usadaEn) return 'USADA';
  return invitacion.expiraEn > ahora ? 'VIGENTE' : 'VENCIDA';
}

// GET /invitaciones: de la más reciente a la más antigua, de 25 en 25
export async function listarInvitaciones({ estado, pagina }) {
  const ahora = new Date();
  const filtros = {
    VIGENTE: { usadaEn: null, expiraEn: { gt: ahora } },
    USADA: { usadaEn: { not: null } },
    VENCIDA: { usadaEn: null, expiraEn: { lte: ahora } },
  };
  const where = estado ? filtros[estado] : {};

  const [total, invitaciones] = await Promise.all([
    prisma.invitacion.count({ where }),
    prisma.invitacion.findMany({
      where,
      orderBy: [{ creadaEn: 'desc' }, { id: 'desc' }],
      skip: (pagina - 1) * POR_PAGINA,
      take: POR_PAGINA,
      select: {
        id: true, token: true, creadaEn: true, expiraEn: true, usadaEn: true,
        empresa: {
          select: {
            id: true, numeroContrato: true, razonSocial: true,
            responsable: { select: { nombres: true, apellidos: true } },
          },
        },
      },
    }),
  ]);

  return {
    invitaciones: invitaciones.map((i) => {
      const estadoInvitacion = estadoDe(i, ahora);
      return {
        id: i.id,
        estado: estadoInvitacion,
        creadaEn: i.creadaEn,
        expiraEn: i.expiraEn,
        usadaEn: i.usadaEn,
        // El token solo sale mientras la invitación está vigente: una usada o vencida no permite recuperarlo
        enlace: estadoInvitacion === 'VIGENTE' ? enlaceDe(i.token) : null,
        empresa: i.empresa ? { id: i.empresa.id, numeroContrato: i.empresa.numeroContrato, nombre: nombreDe(i.empresa) } : null,
      };
    }),
    total, pagina, porPagina: POR_PAGINA, totalPaginas: Math.max(1, Math.ceil(total / POR_PAGINA)),
  };
}