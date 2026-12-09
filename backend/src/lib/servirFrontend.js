import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

// En producción (Railway) el mismo servidor entrega la página compilada (React): un solo dominio, así el
// frontend sigue llamando a /api con rutas relativas y no hace falta CORS. Si no existe frontend/dist (desarrollo
// local, donde el frontend corre con Vite) no se activa nada.
const CARPETA = fileURLToPath(new URL('../../../frontend/dist', import.meta.url));

export function servirFrontend(app) {
  const pagina = path.join(CARPETA, 'index.html');
  if (!fs.existsSync(pagina)) return;

  app.use(express.static(CARPETA));

  // React Router resuelve las rutas en el navegador: cualquier GET que no sea de la API devuelve la página.
  // Una ruta de la API que no existe, o un archivo de /assets que falta, siguen hasta el 404 en JSON.
  app.get('/{*ruta}', (req, res, next) => {
    if (req.path === '/api' || req.path.startsWith('/api/') || req.path.startsWith('/assets/')) return next();
    // El enlace de consulta lleva el token en la URL: la página no se guarda en caché, no se indexa y no envía Referer
    if (req.path.startsWith('/consulta/')) {
      res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex, nofollow' });
    }
    res.sendFile(pagina);
  });
}