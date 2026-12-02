import { Router } from 'express';
import { generar } from './invitaciones.controller.js';
import { sesion } from './superadmin.controller.js';

// Ya llega protegida desde index.js (autenticar + soloSuperadmin)
const router = Router();

router.get('/sesion', sesion);
router.post('/invitaciones', generar);

export default router;