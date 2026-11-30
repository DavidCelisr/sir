import { Router } from 'express';
import { soloRoles } from '../../middlewares/soloRoles.js';
import {
  listar, ver, feed, crear, crearDesdeCotizacion, filtros, cambiarPropietario,
} from './casos.controller.js';

// Ya llegan protegidas desde index.js (autenticar + soloEmpresa)
const router = Router();

// los TRES roles consultan la bandeja y los detalles de todos los casos de su empresa.
router.get('/', listar);
// /filtros va ANTES de /:id; si no, Express leería "filtros" como un id.
router.get('/filtros', filtros);

// los TRES roles cambian el propietario, sin restricciones sobre quién asigna a quién.
// Todo o nada: si un caso no cumple las condiciones, no cambia ninguno.
router.post('/propietario', cambiarPropietario);

router.get('/:id', ver);
router.get('/:id/feed', feed);

// Crear casos: solo el Administrador y el Técnico Líder. El Técnico no crea casos.
router.post('/desde-cotizacion', soloRoles('ADMINISTRADOR', 'TECNICO_LIDER'), crearDesdeCotizacion);
router.post('/', soloRoles('ADMINISTRADOR', 'TECNICO_LIDER'), crear);

export default router;