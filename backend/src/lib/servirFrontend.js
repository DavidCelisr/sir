import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

// En producción (Railway) Servir el frontend compilado desde el mismo servidor en producción.
const CARPETA = fileURLToPath(new URL('../../../frontend/dist', import.meta.url));

export function servirFrontend(app) {
  const pagina = path.join(CARPETA, 'index.html');
  if (!fs.existsSync(pagina)) return;

  app.use(express.static(CARPETA));

  // Enviar las rutas del frontend a React Router y conservar los 404 de API y assets.
  app.get('/{*ruta}', (req, res, next) => {
    if (req.path === '/api' || req.path.startsWith('/api/') || req.path.startsWith('/assets/')) return next();
    // Evitar caché, indexación y envío de Referer en las consultas públicas
    if (req.path.startsWith('/consulta/')) {
      res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex, nofollow' });
    }
    res.sendFile(pagina);
  });
}