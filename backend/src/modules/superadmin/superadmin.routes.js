import { Router } from 'express';
import { generar } from './invitaciones.controller.js';
import { sesion } from './superadmin.controller.js';
import { listar, ver, registrar, cambiarEstado, cambiarContrato } from './empresas.controller.js';

// Ya llega protegida desde index.js (autenticar + soloSuperadmin)
const router = Router();

router.get('/sesion', sesion);

// Empresas: no hay ruta para eliminarlas ni para tocar su operación interna
router.get('/empresas', listar);
router.post('/empresas', registrar);
router.get('/empresas/:id', ver);
router.patch('/empresas/:id/estado', cambiarEstado);
router.patch('/empresas/:id/contrato', cambiarContrato);

router.post('/invitaciones', generar);

export default router;