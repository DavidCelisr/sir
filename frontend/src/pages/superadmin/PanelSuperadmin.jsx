import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useSesionSuperadmin } from '../../auth/SesionSuperadminContext.jsx'
import { numero } from '../../utils/formato.js'

// Panel general: cuatro cifras reales para ver el estado de las empresas de una vista.
// Cada cifra lleva al listado correspondiente, ya filtrado.
export default function PanelSuperadmin() {
  const { superadmin, llamar } = useSesionSuperadmin()
  const [panel, setPanel] = useState(null)
  const [carga, setCarga] = useState('cargando') // 'cargando' | 'listo' | 'error'
  const [version, setVersion] = useState(0) // sube para volver a pedir las cifras

  useEffect(() => {
    let activo = true // evita actualizar el estado si la pantalla ya se cerró
    setCarga('cargando')
    llamar('/api/superadmin/panel')
      .then((respuesta) => {
        if (!activo) return
        setPanel(respuesta)
        setCarga('listo')
      })
      .catch(() => { if (activo) setCarga('error') })
    return () => { activo = false }
  }, [llamar, version])

  return (
    <section>
      <h1>Panel general</h1>
      <p>Bienvenido, {superadmin.nombreUsuario}.</p>

      {carga === 'cargando' && <p>Cargando indicadores…</p>}

      {carga === 'error' && (
        <div className="alerta" role="alert">
          No se pudieron cargar los indicadores.{' '}
          <button type="button" onClick={() => setVersion((v) => v + 1)}>Reintentar</button>
        </div>
      )}

      {carga === 'listo' && (
        <>
          <dl className="info-cuenta">
            <dt>Empresas registradas</dt>
            <dd><Link to="/superadmin/empresas">{numero(panel.empresas.total)}</Link></dd>
            <dt>Empresas activas</dt>
            <dd><Link to="/superadmin/empresas?estado=ACTIVA">{numero(panel.empresas.activas)}</Link></dd>
            <dt>Empresas inactivas</dt>
            <dd><Link to="/superadmin/empresas?estado=INACTIVA">{numero(panel.empresas.inactivas)}</Link></dd>
            <dt>Invitaciones pendientes</dt>
            <dd><Link to="/superadmin/invitaciones?estado=VIGENTE">{numero(panel.invitacionesPendientes)}</Link></dd>
          </dl>
          <p className="ayuda">Una invitación está pendiente cuando sigue vigente (menos de 24 horas) y todavía no se ha usado para registrar una empresa.</p>
          <div className="acciones">
            <button type="button" onClick={() => setVersion((v) => v + 1)}>Actualizar</button>
          </div>
        </>
      )}
    </section>
  )
}