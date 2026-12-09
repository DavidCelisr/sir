import './lib/entorno.js'; // PRIMERO: valida las variables de entorno antes de cargar lo demás
import express from 'express';
import { login } from './modules/superadmin/superadmin.controller.js';
import { autenticar } from './middlewares/autenticar.js';
import { soloSuperadmin } from './middlewares/soloSuperadmin.js';
import rutasSuperadmin from './modules/superadmin/superadmin.routes.js';
import rutasRegistro from './modules/registro/registro.routes.js';
import rutasAuth from './modules/auth/auth.routes.js';
import { soloEmpresa } from './middlewares/soloEmpresa.js';
import rutasUsuarios from './modules/usuarios/usuarios.routes.js';
import rutasRecuperacion from './modules/recuperacion/recuperacion.routes.js';
import rutasSesion from './modules/auth/sesion.routes.js';
import rutasInventario from './modules/inventario/inventario.routes.js';
import rutasClientes from './modules/clientes/clientes.routes.js';
import rutasCotizaciones from './modules/cotizaciones/cotizaciones.routes.js';
import rutasSedes from './modules/sedes/sedes.routes.js';
import rutasCasos from './modules/casos/casos.routes.js';
import rutasSolicitudes from './modules/solicitudes/solicitudes.routes.js';
import rutasNotificaciones from './modules/notificaciones/notificaciones.routes.js';
import rutasConsulta from './modules/consulta/consulta.routes.js';
import rutasFacturas from './modules/facturas/facturas.routes.js';
import { limitarLoginSuperadmin } from './middlewares/limitarLogin.js';
import { manejarErrores, rutaNoEncontrada } from './middlewares/manejarErrores.js';
import { servirFrontend } from './lib/servirFrontend.js';

const app = express();
app.disable('x-powered-by'); // no anunciar con qué está hecho el servidor

app.use(express.json());

// --- RUTAS PÚBLICAS (sin token) ---
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.post('/api/superadmin/login', limitarLoginSuperadmin, login); // el token nace aquí
app.use('/api/registro', rutasRegistro); // la empresa se registra con el token del enlace
app.use('/api/auth', rutasAuth); // login de usuarios de empresa
app.use('/api/auth/recuperar', rutasRecuperacion); // recuperación de contraseña con OTP
app.use('/api/consulta', rutasConsulta);

// --- RUTAS PROTEGIDAS (con token) ---
// Superadministrador: token válido y de tipo "superadmin"
app.use('/api/superadmin', autenticar, soloSuperadmin, rutasSuperadmin);

// Portal de las empresas: token válido, de tipo "empresa", con cuenta y empresa activas
const rutasPortal = express.Router();
rutasPortal.use('/usuarios', rutasUsuarios);
rutasPortal.use('/inventario', rutasInventario);
rutasPortal.use('/clientes', rutasClientes);
rutasPortal.use('/cotizaciones', rutasCotizaciones);
rutasPortal.use('/sedes', rutasSedes);
rutasPortal.use('/casos', rutasCasos);
rutasPortal.use('/facturas', rutasFacturas);
rutasPortal.use('/solicitudes-piezas', rutasSolicitudes);
rutasPortal.use('/notificaciones', rutasNotificaciones);
rutasPortal.use('/sesion', rutasSesion);
app.use('/api/portal', autenticar, soloEmpresa, rutasPortal);

// La página compilada (solo si existe frontend/dist): después de la API y antes del 404
servirFrontend(app);

// Al final de todo: primero las rutas que no existen, y por último el manejador global de errores
app.use(rutaNoEncontrada);
app.use(manejarErrores);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`API en http://localhost:${PORT}`));