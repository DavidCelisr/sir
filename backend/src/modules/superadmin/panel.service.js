import { prisma } from '../../lib/prisma.js';

// Indicadores del panel, calculados en el momento con datos reales (sin gráficas ni históricos).
// Invitaciones pendientes = vigentes y sin usar: la misma definición del listado de invitaciones.
export async function obtenerPanel() {
  const [total, activas, pendientes] = await Promise.all([
    prisma.empresa.count(),
    prisma.empresa.count({ where: { estado: 'ACTIVA' } }),
    prisma.invitacion.count({ where: { usadaEn: null, expiraEn: { gt: new Date() } } }),
  ]);

  return {
    empresas: { total, activas, inactivas: total - activas },
    invitacionesPendientes: pendientes,
  };
}