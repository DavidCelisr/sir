import { NavLink, Outlet, useLocation } from 'react-router'
import { useSesion } from '../auth/SesionContext.jsx'
import { ADMIN_Y_LIDER, opcionesPara } from '../portal/menu.js'
import { ProveedorPestanasCasos } from '../pestanas/PestanasCasos.jsx'
import BarraPestanas from './BarraPestanas.jsx'
import BuscadorGeneral from './BuscadorGeneral.jsx'
import Campana from './Campana.jsx'
import MenuLateral from './MenuLateral.jsx'
import MenuPerfil from './MenuPerfil.jsx'

// Estructura común de las pantallas del portal. La cabecera lleva: el nombre del
// sistema, «Inicio» (la bandeja de casos), el botón lateral de los módulos, el buscador general en la zona central, la
// campana de notificaciones (solo Administrador y Técnico Líder), el círculo de perfil y, en una segunda fila, las
// pestañas: la bandeja fija y los casos abiertos. No muestra datos del usuario ni de la empresa.
export default function LayoutPortal() {
  const { usuario } = useSesion()
  const { pathname } = useLocation()
  return (
    <ProveedorPestanasCasos>
      <header className="cabecera">
        <MenuLateral />

        <strong>SIR</strong>

        <nav aria-label="Principal" className="nav-principal">
          {opcionesPara(usuario.rol).map((opcion) => (
            <NavLink key={opcion.ruta} to={opcion.ruta}>
              {opcion.texto}
            </NavLink>
          ))}
        </nav>

        <BuscadorGeneral />

        {/* El Técnico no recibe notificaciones */}
        {ADMIN_Y_LIDER.includes(usuario.rol) && <Campana />}

        <MenuPerfil />

        <BarraPestanas />
      </header>

      {/* La bandeja y el detalle de un caso ocupan todo el ancho disponible; las demás pantallas conservan su ancho de lectura */}
      <main
        className={
          pathname === '/inicio' || /^\/casos\/\d+$/.test(pathname)
            ? 'ancho'
            : undefined
        }
      >
        <Outlet />
      </main>
    </ProveedorPestanasCasos>
  )
}