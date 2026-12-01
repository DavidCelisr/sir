import { Router } from 'express';
import { soloRoles } from '../../middlewares/soloRoles.js';
import { listar, metricas, ver } from './facturas.controller.js';

// Ya llegan protegidas desde index.js (autenticar + soloEmpresa)
const router = Router();

// el módulo financiero es SOLO del Administrador; el Técnico Líder no tiene acceso. Se protege en
// un solo punto, para que no se pueda olvidar ninguna ruta.
router.use(soloRoles('ADMINISTRADOR'));

router.get('/', listar);
// /metricas va ANTES de /:id; si no, Express leería "metricas" como un id.
router.get('/metricas', metricas);
router.get('/:id', ver);

// Solo consultas: no hay POST, PATCH ni DELETE. Una factura es inmutable y PostgreSQL lo garantiza.

export default router;