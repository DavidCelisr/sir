import { Router } from 'express';
import { soloRoles } from '../../middlewares/soloRoles.js';
import { listar, piezas, crear, ver, enviar } from './cotizaciones.controller.js';

// Rutas protegidas por autenticación y acceso de empresa en index.js.
const router = Router();

// El módulo está disponible para Administrador y Técnico Líder.
// Se aplica el permiso a todas las rutas; los demás roles reciben 403.
router.use(soloRoles('ADMINISTRADOR', 'TECNICO_LIDER'));

// /piezas va ANTES de /:id; si no, Express leería "piezas" como un id.
router.get('/piezas', piezas);
router.get('/', listar);
router.post('/', crear);
router.get('/:id', ver);
router.post('/:id/enviar', enviar);

// No hay PATCH ni DELETE: la cotización no se modifica ni se elimina.
// Además, un disparador de PostgreSQL lo impide aunque se llegue directo a la base de datos.

export default router;