import { NavLink, Outlet, useLocation } from 'react-router'
import { useSesion } from '../auth/SesionContext.jsx'
import { opcionesPara } from '../portal/menu.js'
import BuscadorGeneral from './BuscadorGeneral.jsx'
import MenuLateral from './MenuLateral.jsx'
import MenuPerfil from './MenuPerfil.jsx'

// Estructura común de las pantallas del portal. La cabecera lleva: el nombre del sistema,
// «Inicio» (la bandeja de casos), el botón lateral de los módulos, el buscador general en la zona central y, en el
// extremo derecho, el círculo de perfil. No muestra datos del usuario ni de la empresa.
export default function LayoutPortal() {
  const { usuario } = useSesion()
  const { pathname } = useLocation()
  return (
    <>
      <header className="cabecera">
        <strong>SIR</strong>

        <nav aria-label="Principal" className="nav-principal">
          {opcionesPara(usuario.rol).map((opcion) => (
            <NavLink key={opcion.ruta} to={opcion.ruta}>{opcion.texto}</NavLink>
          ))}
        </nav>

        <MenuLateral />
        <BuscadorGeneral />
        <MenuPerfil />
      </header>

      {/* La bandeja ocupa todo el ancho disponible; las demás pantallas conservan su ancho de lectura */}
      <main className={pathname === '/inicio' ? 'ancho' : undefined}>
        <Outlet />
      </main>
    </>
  )
}