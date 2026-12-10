import jwt from 'jsonwebtoken';

// Verifica el token y establece los datos de autenticación en req.auth.
// Los permisos se validan en los middlewares correspondientes.
export function autenticar(req, res, next) {
  const [esquema, token] = (req.headers.authorization ?? '').split(' ');

  if (esquema !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'No autenticado' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    // Estos campos corresponden a los tokens de empresa y provienen del token firmado 
    req.auth = {
      id: Number(payload.sub),
      tipo: payload.tipo,
      rol: payload.rol,
      empresaId: payload.empresaId,
    };
    next();
  } catch {
    return res.status(401).json({ error: 'Token inválido o vencido' });
  }
}