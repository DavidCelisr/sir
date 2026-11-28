import { prisma } from './prisma.js';

// Nombre de la empresa para los correos: la razón social (persona jurídica) o el nombre del titular
// (persona natural). Misma regla que la sesión y las cotizaciones.
export async function nombreDeEmpresa(empresaId) {
  const empresa = await prisma.empresa.findUnique({
    where: { id: empresaId },
    select: { tipoAfiliacion: true, razonSocial: true, responsable: { select: { nombres: true, apellidos: true } } },
  });
  if (!empresa) return 'SIR';
  if (empresa.tipoAfiliacion === 'PERSONA_JURIDICA') return empresa.razonSocial || 'SIR';
  return `${empresa.responsable?.nombres ?? ''} ${empresa.responsable?.apellidos ?? ''}`.trim() || 'SIR';
}