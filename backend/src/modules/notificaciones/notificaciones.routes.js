import { Router } from 'express';
import { soloRoles } from '../../middlewares/soloRoles.js';
import { listar, marcarLeida, marcarTodas, eliminarTodas } from './notificaciones.controller.js';

// Ya llegan protegidas desde index.js (autenticar + soloEmpresa)
const router = Router();

// la campana es solo del Administrador y del Técnico Líder. El Técnico no recibe notificaciones y no tiene
// campana: todo el módulo se protege en un solo punto, para que no se pueda olvidar ninguna ruta.
router.use(soloRoles('ADMINISTRADOR', 'TECNICO_LIDER'));

router.get('/', listar);
router.post('/marcar-leidas', marcarTodas);
router.post('/:id/leida', marcarLeida);
router.delete('/', eliminarTodas);

// No hay endpoint para crear: las notificaciones las crea el sistema, en la transacción de la solicitud.

export default router;