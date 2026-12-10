import { Router } from 'express';
import { login } from './auth.controller.js';
import { limitarLoginEmpresa } from '../../middlewares/limitarLogin.js';

// Rutas PÚBLICAS: el login es lo que genera el token.
const router = Router();

// Se ejecuta antes del controller para bloquear los intentos excedidos antes de validar credenciales.
router.post('/login', limitarLoginEmpresa, login);

export default router;
