import { prisma } from './prisma.js';

// Obtener el nombre de la empresa según su tipo de afiliación.
export async function nombreDeEmpresa(empresaId) {
  const empresa = await prisma.empresa.findUnique({
    where: { id: empresaId },
    select: { tipoAfiliacion: true, razonSocial: true, responsable: { select: { nombres: true, apellidos: true } } },
  });
  if (!empresa) return 'SIR';
  if (empresa.tipoAfiliacion === 'PERSONA_JURIDICA') return empresa.razonSocial || 'SIR';
  return `${empresa.responsable?.nombres ?? ''} ${empresa.responsable?.apellidos ?? ''}`.trim() || 'SIR';
}