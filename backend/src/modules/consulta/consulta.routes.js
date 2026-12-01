import { Router } from 'express';
import { limitarConsultas } from './consulta.limitador.js';
import { consultar } from './consulta.controller.js';

// Rutas PÚBLICAS: sin autenticación. Se montan fuera del portal, antes de él.
const router = Router();

// Privacidad: el token va en la URL, así que nada se guarda en caché ni se indexa, y no se envía Referer
router.use((req, res, next) => {
  res.set({
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex, nofollow',
  });
  next();
});

// 30 consultas por minuto por dirección IP 
router.use(limitarConsultas);

router.get('/:token', consultar);

// Solo lectura: no hay POST, PATCH ni DELETE.

export default router;