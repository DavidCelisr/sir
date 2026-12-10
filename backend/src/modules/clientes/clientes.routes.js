import { Router } from 'express';
import { soloRoles } from '../../middlewares/soloRoles.js';
import { buscar, porDocumento, ver, editar, historialCasos, historialCotizaciones } from './clientes.controller.js';

// Rutas protegidas por autenticación y acceso de empresa en index.js.
const router = Router();

// Consulta disponible para los tres roles.
router.get('/', buscar);

// Consulta y edición de clientes disponibles para Administrador y Técnico Líder.
// El cliente se registra desde una cotización o un caso y no se elimina.
// Esta ruta debe ir antes de /:id para evitar conflictos.
router.get('/por-documento', soloRoles('ADMINISTRADOR', 'TECNICO_LIDER'), porDocumento);
router.get('/:id', ver);
router.patch('/:id', soloRoles('ADMINISTRADOR', 'TECNICO_LIDER'), editar);

// Cada historial tiene su propia ruta y control de permisos.
router.get('/:id/casos', historialCasos);
router.get('/:id/cotizaciones', soloRoles('ADMINISTRADOR', 'TECNICO_LIDER'), historialCotizaciones);

export default router;