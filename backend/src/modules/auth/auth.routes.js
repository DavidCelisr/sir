import { Router } from 'express';
import { login } from './auth.controller.js';
import { limitarLoginEmpresa } from '../../middlewares/limitarLogin.js';

// Rutas PÚBLICAS: el login es lo que genera el token.
const router = Router();

// El límite de intentos fallidos va antes del controller: un bloqueado no llega a comparar claves
router.post('/login', limitarLoginEmpresa, login);

export default router;
