import { Routes, Route, Navigate } from 'react-router'
import RegistroEmpresa from './pages/RegistroEmpresa.jsx'
import Portal from './pages/Portal.jsx'
import NoEncontrada from './pages/NoEncontrada.jsx'
import Inicio from './pages/Inicio.jsx'
import CambiarPassword from './pages/CambiarPassword.jsx'
import ActualizarDatos from './pages/ActualizarDatos.jsx'
import Usuarios from './pages/Usuarios.jsx'
import UsuarioNuevo from './pages/UsuarioNuevo.jsx'
import Inventario from './pages/Inventario.jsx'
import RutaProtegida from './components/RutaProtegida.jsx'
import RutaRol from './components/RutaRol.jsx'
import LayoutPortal from './components/LayoutPortal.jsx'
import { ADMIN_Y_LIDER, SOLO_ADMINISTRADOR } from './portal/menu.js'
import PiezaNueva from './pages/PiezaNueva.jsx'
import Cotizaciones from './pages/Cotizaciones.jsx'
import CotizacionNueva from './pages/CotizacionNueva.jsx'
import CotizacionDetalle from './pages/CotizacionDetalle.jsx'
import Sedes from './pages/Sedes.jsx'
import SedeNueva from './pages/SedeNueva.jsx'
import SedeEditar from './pages/SedeEditar.jsx'
import CasoNuevo from './pages/CasoNuevo.jsx'
import CasoEnPestana from './pages/CasoEnPestana.jsx'
import CasoDesdeCotizacion from './pages/CasoDesdeCotizacion.jsx'
import ClienteFicha from './pages/ClienteFicha.jsx'
import SolicitudesPiezas from './pages/SolicitudesPiezas.jsx'
import ConsultaPublica from './pages/ConsultaPublica.jsx'
import Facturas from './pages/Facturas.jsx'
import FacturaDetalle from './pages/FacturaDetalle.jsx'
import MetricasFacturacion from './pages/MetricasFacturacion.jsx'
import RaizSuperadmin from './pages/superadmin/RaizSuperadmin.jsx'
import LoginSuperadmin from './pages/superadmin/LoginSuperadmin.jsx'
import PanelSuperadmin from './pages/superadmin/PanelSuperadmin.jsx'
import Empresas from './pages/superadmin/Empresas.jsx'
import EmpresaDetalle from './pages/superadmin/EmpresaDetalle.jsx'
import EmpresaNueva from './pages/superadmin/EmpresaNueva.jsx'
import Invitaciones from './pages/superadmin/invitaciones.jsx'
import RutaSuperadmin from './components/superadmin/RutaSuperadmin.jsx'
import LayoutSuperadmin from './components/superadmin/LayoutSuperadmin.jsx'

// Mapa de pantallas: cada URL muestra una pantalla del documento de definición.
export default function App() {
  return (
    <Routes>
      {/* Pantalla 1: el enlace de invitación */}
      <Route path="/invitacion/:token" element={<RegistroEmpresa />} />

      {/* Pantalla 2: portal de ingreso (la bienvenida por correo apunta a /portal) */}
      <Route path="/portal" element={<Portal />} />

      {/* Consulta pública del caso: sin sesión, fuera del portal */}
      <Route path="/consulta/:token" element={<ConsultaPublica />} />

      {/* Superadministrador: acceso y sesión propios, separados del portal de empresas.
          Cada módulo nuevo agrega su ruta dentro del bloque protegido. */}
      <Route path="/superadmin" element={<RaizSuperadmin />}>
        <Route index element={<LoginSuperadmin />} />
        <Route element={<RutaSuperadmin><LayoutSuperadmin /></RutaSuperadmin>}>
          <Route path="panel" element={<PanelSuperadmin />} />
          <Route path="empresas" element={<Empresas />} />
          <Route path="empresas/nueva" element={<EmpresaNueva />} />
          <Route path="empresas/:id" element={<EmpresaDetalle />} />
          <Route path="invitaciones" element={<Invitaciones />} />
        </Route>
      </Route>

      {/* la raíz lleva al portal. */}
      <Route path="/" element={<Navigate to="/portal" replace />} />

      {/* Todo lo que está aquí dentro exige sesión y usa la cabecera.
          Cada módulo nuevo agrega su ruta en este bloque. */}
      <Route element={<RutaProtegida><LayoutPortal /></RutaProtegida>}>
        <Route path="/inicio" element={<Inicio />} />
        <Route path="/actualizar-datos" element={<ActualizarDatos />} />
        <Route path="/cambiar-password" element={<CambiarPassword />} />
        {/* Gestión de usuarios: Administrador y Técnico Líder */}
        <Route path="/usuarios" element={<RutaRol roles={ADMIN_Y_LIDER}><Usuarios /></RutaRol>} />
        <Route path="/usuarios/nuevo" element={<RutaRol roles={ADMIN_Y_LIDER}><UsuarioNuevo /></RutaRol>} />
        {/* Módulos del panel lateral. Inventario: Administrador y Técnico Líder */}
        <Route path="/inventario" element={<RutaRol roles={ADMIN_Y_LIDER}><Inventario /></RutaRol>} />
        <Route path="/inventario/nueva" element={<RutaRol roles={ADMIN_Y_LIDER}><PiezaNueva /></RutaRol>} />
        {/* Inventario a Solicitudes: Administrador y Técnico Líder */}
        <Route path="/inventario/solicitudes" element={<RutaRol roles={ADMIN_Y_LIDER}><SolicitudesPiezas /></RutaRol>} />
        {/* Cotizaciones: Administrador y Técnico Líder */}
        <Route path="/cotizaciones" element={<RutaRol roles={ADMIN_Y_LIDER}><Cotizaciones /></RutaRol>} />
        <Route path="/cotizaciones/nueva" element={<RutaRol roles={ADMIN_Y_LIDER}><CotizacionNueva /></RutaRol>} />
        <Route path="/cotizaciones/:id" element={<RutaRol roles={ADMIN_Y_LIDER}><CotizacionDetalle /></RutaRol>} />
        {/* Facturación (facturas y métricas): solo el Administrador */}
        <Route path="/facturacion" element={<RutaRol roles={SOLO_ADMINISTRADOR}><Facturas /></RutaRol>} />
        <Route path="/facturacion/metricas" element={<RutaRol roles={SOLO_ADMINISTRADOR}><MetricasFacturacion /></RutaRol>} />
        <Route path="/facturacion/:id" element={<RutaRol roles={SOLO_ADMINISTRADOR}><FacturaDetalle /></RutaRol>} />
        {/* Sedes: solo el Administrador */}
        <Route path="/sedes" element={<RutaRol roles={SOLO_ADMINISTRADOR}><Sedes /></RutaRol>} />
        <Route path="/sedes/nueva" element={<RutaRol roles={SOLO_ADMINISTRADOR}><SedeNueva /></RutaRol>} />
        <Route path="/sedes/:id/editar" element={<RutaRol roles={SOLO_ADMINISTRADOR}><SedeEditar /></RutaRol>} />
        {/* Casos: la bandeja es /inicio. Crear: Administrador y Técnico Líder; consultar: los tres roles */}
        <Route path="/casos/nuevo" element={<RutaRol roles={ADMIN_Y_LIDER}><CasoNuevo /></RutaRol>} />
        <Route path="/casos/:id" element={<CasoEnPestana />} />
        <Route path="/cotizaciones/:id/crear-caso" element={<RutaRol roles={ADMIN_Y_LIDER}><CasoDesdeCotizacion /></RutaRol>} />
        {/* Ficha del cliente: los tres roles (el historial de cotizaciones se limita a Administrador y Líder dentro de la pantalla) */}
        <Route path="/clientes/:id" element={<ClienteFicha />} />
      </Route>

      {/* Cualquier otra dirección */}
      <Route path="*" element={<NoEncontrada />} />
    </Routes>
  )
}