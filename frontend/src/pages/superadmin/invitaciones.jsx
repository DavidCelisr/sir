import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useSesionSuperadmin } from '../../auth/SesionSuperadminContext.jsx'
import { ETIQUETA_ESTADO_INVITACION } from '../../constants/invitaciones.js'
import { fechaHora } from '../../utils/formato.js'

const OPCIONES_ESTADO = [
  { valor: '', etiqueta: 'Todas' },
  { valor: 'VIGENTE', etiqueta: 'Vigentes' },
  { valor: 'USADA', etiqueta: 'Usadas' },
  { valor: 'VENCIDA', etiqueta: 'Vencidas' },
]

// Invitaciones de registro. El enlace se entrega a mano a la empresa. Reglas: vigencia fija de 24 h,
// un solo uso; una invitación vencida o usada no se reactiva ni se modifica: se genera una NUEVA.
// El estado y la página viajan en la dirección (?estado=&pagina=).
export default function Invitaciones() {
  const { llamar } = useSesionSuperadmin()
  const [params, setParams] = useSearchParams()

  const estado = ['VIGENTE', 'USADA', 'VENCIDA'].includes(params.get('estado')) ? params.get('estado') : ''
  const numeroPagina = Number(params.get('pagina'))
  const pagina = Number.isInteger(numeroPagina) && numeroPagina >= 1 ? numeroPagina : 1

  const [datos, setDatos] = useState(null)
  const [carga, setCarga] = useState('cargando') // 'cargando' | 'listo' | 'error'
  const [version, setVersion] = useState(0) // sube para volver a pedir el listado
  const [aviso, setAviso] = useState('') // «Enlace copiado.», «Invitación generada.»…
  const [errorAccion, setErrorAccion] = useState('')
  const [generando, setGenerando] = useState(false)
  const [manual, setManual] = useState('') // enlace a copiar a mano si el navegador no deja hacerlo
  const campoManual = useRef(null)

  useEffect(() => {
    let activo = true // evita actualizar el estado si la pantalla ya se cerró
    setCarga((actual) => (actual === 'listo' ? actual : 'cargando')) // al refrescar no se parpadea
    const consulta = new URLSearchParams({ pagina: String(pagina) })
    if (estado) consulta.set('estado', estado)

    llamar(`/api/superadmin/invitaciones?${consulta}`)
      .then((respuesta) => {
        if (!activo) return
        setDatos(respuesta)
        setCarga('listo')
      })
      .catch(() => { if (activo) setCarga('error') })
    return () => { activo = false }
  }, [llamar, estado, pagina, version])

  // Con el cuadro de copia manual visible, el enlace queda seleccionado
  useEffect(() => { if (manual) campoManual.current?.select() }, [manual])

  function aplicar(cambios) {
    const siguiente = new URLSearchParams(params)
    for (const [clave, valor] of Object.entries({ pagina: '', ...cambios })) {
      if (valor) siguiente.set(clave, valor)
      else siguiente.delete(clave)
    }
    setParams(siguiente)
  }

  // Copia el enlace al portapapeles; si el navegador no lo permite, lo deja listo para copiar a mano
  const copiar = useCallback(async (enlace) => {
    setErrorAccion('')
    setManual('')
    try {
      await navigator.clipboard.writeText(enlace)
      setAviso('Enlace copiado. Entréguelo a la empresa.')
    } catch {
      setAviso('')
      setManual(enlace)
    }
  }, [])

  // Un enlace que ya venció mientras la pantalla seguía abierta no se copia
  function copiarVigente(invitacion) {
    if (new Date(invitacion.expiraEn) <= new Date()) {
      setAviso('')
      setErrorAccion('Esa invitación ya venció. Actualice el listado y genere una nueva.')
      setVersion((v) => v + 1)
      return
    }
    copiar(invitacion.enlace)
  }

  // Siempre crea una invitación NUEVA; las anteriores no se tocan
  async function generar() {
    setErrorAccion('')
    setManual('')
    setAviso('')
    setGenerando(true)
    try {
      const nueva = await llamar('/api/superadmin/invitaciones', { metodo: 'POST' })
      await copiar(nueva.enlace)
      setAviso((previo) => (previo ? `Invitación generada. ${previo}` : 'Invitación generada.'))
      if (estado === 'USADA' || estado === 'VENCIDA') aplicar({ estado: '' }) // la nueva está vigente: mostrarla
      else if (pagina !== 1) aplicar({})
      setVersion((v) => v + 1)
    } catch (error) {
      setErrorAccion(error.message)
    } finally {
      setGenerando(false)
    }
  }

  return (
    <section>
      <h1>Invitaciones</h1>
      <p>
        Cada invitación es un enlace de registro de un solo uso que vence 24 horas después de generarse.
        Entregue el enlace a la empresa manualmente.
      </p>

      <div className="acciones">
        <button type="button" onClick={generar} disabled={generando}>
          {generando ? 'Generando…' : 'Generar invitación'}
        </button>
        <button type="button" onClick={() => setVersion((v) => v + 1)}>Actualizar</button>
      </div>

      {/* Región de estado: los lectores de pantalla anuncian «Enlace copiado» */}
      <div role="status">{aviso && <div className="exito">{aviso}</div>}</div>
      {errorAccion && <div className="alerta" role="alert">{errorAccion}</div>}

      {manual && (
        <div className="alerta" role="alert">
          <p>No se pudo copiar automáticamente. Copie el enlace con Ctrl+C:</p>
          <input ref={campoManual} readOnly value={manual} aria-label="Enlace de invitación"
            onFocus={(e) => e.target.select()} style={{ width: '100%' }} />
        </div>
      )}

      <div className="barra-listado">
        <div>
          <label htmlFor="filtro-estado-invitacion">Estado </label>
          <select id="filtro-estado-invitacion" value={estado} onChange={(e) => aplicar({ estado: e.target.value })}>
            {OPCIONES_ESTADO.map((o) => <option key={o.valor} value={o.valor}>{o.etiqueta}</option>)}
          </select>
        </div>
      </div>

      {carga === 'cargando' && <p>Cargando invitaciones…</p>}

      {carga === 'error' && (
        <div className="alerta" role="alert">
          No se pudieron cargar las invitaciones.{' '}
          <button type="button" onClick={() => setVersion((v) => v + 1)}>Reintentar</button>
        </div>
      )}

      {carga === 'listo' && datos.invitaciones.length === 0 && (
        <p>{estado ? 'No hay invitaciones en ese estado.' : 'Todavía no se ha generado ninguna invitación.'}</p>
      )}

      {carga === 'listo' && datos.invitaciones.length > 0 && (
        <>
          <p>{datos.total} {datos.total === 1 ? 'invitación' : 'invitaciones'}</p>

          <div className="tabla-contenedor">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Creada</th>
                  <th>Vence</th>
                  <th>Estado</th>
                  <th>Empresa registrada</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {datos.invitaciones.map((i) => (
                  <tr key={i.id}>
                    <td>{fechaHora(i.creadaEn)}</td>
                    <td>{fechaHora(i.expiraEn)}</td>
                    <td>{ETIQUETA_ESTADO_INVITACION[i.estado]}</td>
                    <td>
                      {i.empresa
                        ? <Link to={`/superadmin/empresas/${i.empresa.id}`}>Contrato {i.empresa.numeroContrato} · {i.empresa.nombre}</Link>
                        : '—'}
                    </td>
                    <td>
                      {i.estado === 'VIGENTE' && (
                        <button type="button" onClick={() => copiarVigente(i)}>Copiar enlace</button>
                      )}
                      {i.estado === 'VENCIDA' && (
                        <button type="button" onClick={generar} disabled={generando}>Generar nueva</button>
                      )}
                      {i.estado === 'USADA' && 'Ya se usó'}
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