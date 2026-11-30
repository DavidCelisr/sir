import { Router } from 'express';
import { soloRoles } from '../../middlewares/soloRoles.js';
import { crear, listar, delCaso, eliminar } from './solicitudes.controller.js';

// Ya llegan protegidas desde index.js (autenticar + soloEmpresa)
const router = Router();

// solo el TÉCNICO solicita. Si el propietario es Administrador o Líder, registra la pieza directamente
// en el inventario. Solo desde el caso: el Técnico no accede al módulo Inventario.
router.post('/', soloRoles('TECNICO'), crear);

// Los tres roles ven las pendientes de un caso (pestaña Materiales, solo lectura). Va ANTES de /:id.
router.get('/caso/:casoId', delCaso);

// Inventario → Solicitudes: solo el Administrador y el Técnico Líder consultan y eliminan.
router.get('/', soloRoles('ADMINISTRADOR', 'TECNICO_LIDER'), listar);
router.delete('/:id', soloRoles('ADMINISTRADOR', 'TECNICO_LIDER'), eliminar);

// No hay PATCH, ni aprobar, ni rechazar, ni estados.

export default router;