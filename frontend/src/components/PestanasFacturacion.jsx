import { NavLink, useSearchParams } from 'react-router'

// Pestañas del módulo Facturación: «Facturas» y «Métricas». Son enlaces a rutas reales (/facturacion y
// /facturacion/metricas), igual que las de Inventario. Llevan consigo el período (?desde&hasta), para que al pasar de
// una a otra no se pierda. El módulo es solo del Administrador: los permisos reales los aplica el backend.
export default function PestanasFacturacion() {
  const [parametros] = useSearchParams()
  const periodo = new URLSearchParams()
  for (const nombre of ['desde', 'hasta']) {
    if (parametros.get(nombre)) periodo.set(nombre, parametros.get(nombre))
  }
  const search = periodo.toString() ? `?${periodo}` : ''

  return (
    <nav className="pestanas-modulo" aria-label="Secciones de Facturación">
      <ul>
        {/* «end»: /facturacion/metricas no debe marcar también «Facturas» como activa */}
        <li><NavLink to={{ pathname: '/facturacion', search }} end>Facturas</NavLink></li>
        <li><NavLink to={{ pathname: '/facturacion/metricas', search }}>Métricas</NavLink></li>
      </ul>
    </nav>
  )
}