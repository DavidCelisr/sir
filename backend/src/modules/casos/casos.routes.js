import { Router } from 'express';
import { soloRoles } from '../../middlewares/soloRoles.js';
import {
  listar, ver, feed, crear, crearDesdeCotizacion, filtros, cambiarPropietario,
} from './casos.controller.js';
import {
  gestion, estado, detalles, realizado, notaCertificacion, certificacion, cancelar,
} from './casos.gestion.controller.js';
import * as materiales from './casos.materiales.controller.js';
import * as cierre from './casos.cierre.controller.js';

// Ya llegan protegidas desde index.js (autenticar + soloEmpresa)
const router = Router();

// los TRES roles consultan la bandeja y los detalles de todos los casos de su empresa.
router.get('/', listar);
// /filtros y /piezas van ANTES de /:id; si no, Express leería "filtros" o "piezas" como un id.
router.get('/filtros', filtros);
router.get('/piezas', materiales.piezas); // piezas para «Agregar material» (los tres roles)

// los TRES roles cambian el propietario, sin restricciones sobre quién asigna a quién.
router.post('/propietario', cambiarPropietario);

router.get('/:id', ver);
router.get('/:id/feed', feed);
router.get('/:id/gestion', gestion);

// los TRES roles cambian el estado a mano, editan el diagnóstico y el serial, agregan «Lo realizado» y cancelan.
// «Cerrado» NO se alcanza por /estado: tiene su propio endpoint.
router.patch('/:id/estado', estado);
router.patch('/:id/detalles', detalles);
router.post('/:id/realizado', realizado);
router.post('/:id/cancelar', cancelar);

// los TRES roles consultan, agregan y quitan materiales en casos abiertos. No reservan ni descuentan stock.
router.get('/:id/materiales', materiales.listar);
router.post('/:id/materiales', materiales.agregar);
router.delete('/:id/materiales/:materialId', materiales.quitar);

// servicios del caso. Los tres roles los leen; agregar y quitar lo decide el servicio (Administrador, Líder, o
// Técnico propietario del caso).
router.get('/:id/servicios', cierre.listarServicios);
router.post('/:id/servicios', cierre.agregarServicio);
router.delete('/:id/servicios/:servicioId', cierre.quitarServicio);

// el cierre. El resumen lo leen los tres roles; cerrar exige ser el propietario (el servicio lo comprueba con el
// caso bloqueado) y, para un Técnico, la certificación.
router.get('/:id/cierre', cierre.resumen);
router.post('/:id/cerrar', cierre.cerrar);

// las notas, los tres roles. La casilla de certificación exige además ser el propietario del caso.
router.post('/:id/notas-certificacion', notaCertificacion);
router.patch('/:id/certificacion', soloRoles('ADMINISTRADOR', 'TECNICO_LIDER'), certificacion);

// Crear casos: solo el Administrador y el Técnico Líder. El Técnico no crea casos.
router.post('/desde-cotizacion', soloRoles('ADMINISTRADOR', 'TECNICO_LIDER'), crearDesdeCotizacion);
router.post('/', soloRoles('ADMINISTRADOR', 'TECNICO_LIDER'), crear);

export default router;