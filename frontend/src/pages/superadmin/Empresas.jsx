import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { useSesionSuperadmin } from '../../auth/SesionSuperadminContext.jsx'
import {
  ETIQUETA_AFILIACION, ETIQUETA_ESTADO_EMPRESA, textoDocumento,
} from '../../constants/empresas.js'

const OPCIONES_ESTADO = [
  { valor: '', etiqueta: 'Todas' },
  { valor: 'ACTIVA', etiqueta: 'Activas' },
  { valor: 'INACTIVA', etiqueta: 'Inactivas' },
]

// Listado de TODAS las empresas (activas e inactivas), de 25 en 25, con búsqueda por nombre,
// documento o número de contrato y filtro por estado. La búsqueda, el filtro y la página viajan
// en la dirección (?busqueda=&estado=&pagina=) para que «Volver al listado» los conserve.
export default function Empresas() {
  const { llamar } = useSesionSuperadmin()
  const ubicacion = useLocation()
  const [params, setParams] = useSearchParams()

  const busqueda = params.get('busqueda') ?? ''
  const estado = ['ACTIVA', 'INACTIVA'].includes(params.get('estado')) ? params.get('estado') : ''
  const numeroPagina = Number(params.get('pagina'))
  const pagina = Number.isInteger(numeroPagina) && numeroPagina >= 1 ? numeroPagina : 1

  const [texto, setTexto] = useState(busqueda) // lo que se está escribiendo
  const [datos, setDatos] = useState(null)
  const [carga, setCarga] = useState('cargando') // 'cargando' | 'listo' | 'error'
  const [version, setVersion] = useState(0) // sube para volver a pedir el listado

  useEffect(() => {
    let activo = true // evita actualizar el estado si la pantalla ya se cerró
    setCarga('cargando')
    const consulta = new URLSearchParams({ pagina: String(pagina) })
    if (busqueda) consulta.set('busqueda', busqueda)
    if (estado) consulta.set('estado', estado)

    llamar(`/api/superadmin/empresas?${consulta}`)
      .then((respuesta) => {
        if (!activo) return
        setDatos(respuesta)
        setCarga('listo')
      })
      .catch(() => { if (activo) setCarga('error') })
    return () => { activo = false }
  }, [llamar, busqueda, estado, pagina, version])

  // Cambia parte de la consulta; al cambiar la búsqueda o el filtro se vuelve a la página 1
  function aplicar(cambios) {
    const siguiente = new URLSearchParams(params)
    for (const [clave, valor] of Object.entries({ pagina: '', ...cambios })) {
      if (valor) siguiente.set(clave, valor)
      else siguiente.delete(clave)
    }
    setParams(siguiente)
  }

  // La búsqueda se aplica con Enter o con el botón, no en cada tecla
  function buscar(e) {
    e.preventDefault()
    aplicar({ busqueda: texto.trim() })
  }

  function limpiar() {
    setTexto('')
    aplicar({ busqueda: '' })
  }

  const hayFiltros = busqueda || estado

  return (
    <section>
      <h1>Empresas</h1>

      {/* Alternativa excepcional: el registro normal es por invitación */}
      <p><Link to="/superadmin/empresas/nueva" className="boton-enlace">Registrar empresa</Link></p>

      <div className="barra-listado">
        <form onSubmit={buscar} className="buscador" role="search">
          <label htmlFor="busqueda-empresa">Buscar por nombre, documento o número de contrato</label>
          <input id="busqueda-empresa" type="search" value={texto} maxLength={60} autoComplete="off"
            onChange={(e) => setTexto(e.target.value)} />
          <button type="submit">Buscar</button>
          {busqueda && <button type="button" onClick={limpiar}>Limpiar búsqueda</button>}
        </form>

        <div>
          <label htmlFor="filtro-estado">Estado </label>
          <select id="filtro-estado" value={estado} onChange={(e) => aplicar({ estado: e.target.value })}>
            {OPCIONES_ESTADO.map((o) => <option key={o.valor} value={o.valor}>{o.etiqueta}</option>)}
          </select>
        </div>
      </div>

      {carga === 'cargando' && <p>Cargando empresas…</p>}

      {carga === 'error' && (
        <div className="alerta" role="alert">
          No se pudieron cargar las empresas.{' '}
          <button type="button" onClick={() => setVersion((v) => v + 1)}>Reintentar</button>
        </div>
      )}

      {carga === 'listo' && datos.empresas.length === 0 && (
        <p>{hayFiltros ? 'No hay empresas que coincidan con la búsqueda.' : 'Todavía no hay empresas registradas.'}</p>
      )}

      {carga === 'listo' && datos.empresas.length > 0 && (
        <>
          <p>{datos.total} {datos.total === 1 ? 'empresa' : 'empresas'}</p>

          <div className="tabla-contenedor">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Contrato</th>
                  <th>Empresa</th>
                  <th>Documento</th>
                  <th>Afiliación</th>
                  <th>Ciudad</th>
                  <th>Estado</th>
                  <th>Usuario principal</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {datos.empresas.map((e) => (
                  <tr key={e.id}>
                    <td>{e.numeroContrato}</td>
                    <td>{e.nombre}</td>
                    <td>{textoDocumento(e.documento)}</td>
                    <td>{ETIQUETA_AFILIACION[e.tipoAfiliacion]}</td>
                    <td>{e.ciudad}</td>
                    <td>{ETIQUETA_ESTADO_EMPRESA[e.estado]}</td>
                    <td>{e.usuarioPrincipal ? `${e.usuarioPrincipal.nombre} (${e.usuarioPrincipal.nombreUsuario})` : 'Pendiente de crear'}</td>
                    <td>
                      {/* Enlace real: se alcanza con el teclado. La búsqueda viaja para «Volver al listado» */}
                      <Link to={`/superadmin/empresas/${e.id}`} state={{ volver: ubicacion.search }}
                        aria-label={`Ver detalle de ${e.nombre}`}>Ver detalle</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {datos.totalPaginas > 1 && (
            <nav aria-label="Paginación" className="paginacion">
              <button type="button" disabled={pagina <= 1} onClick={() => aplicar({ pagina: String(pagina - 1) })}>Anterior</button>
              <span>Página {datos.pagina} de {datos.totalPaginas}</span>
              <button type="button" disabled={pagina >= datos.totalPaginas} onClick={() => aplicar({ pagina: String(pagina + 1) })}>Siguiente</button>
            </nav>
          )}
        </>
      )}
    </section>
  )
}