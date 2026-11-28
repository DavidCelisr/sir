import { Router } from 'express';
import { soloRoles } from '../../middlewares/soloRoles.js';
import { listar, ver, crear, crearDesdeCotizacion } from './casos.controller.js';

// Ya llegan protegidas desde index.js (autenticar + soloEmpresa)
const router = Router();

// los TRES roles consultan la bandeja y los detalles de todos los casos de su empresa.
router.get('/', listar);
router.get('/:id', ver);

// Crear casos: solo el Administrador y el Técnico Líder (RN-16). El Técnico no crea casos.
router.post('/desde-cotizacion', soloRoles('ADMINISTRADOR', 'TECNICO_LIDER'), crearDesdeCotizacion);
router.post('/', soloRoles('ADMINISTRADOR', 'TECNICO_LIDER'), crear);

export default router;