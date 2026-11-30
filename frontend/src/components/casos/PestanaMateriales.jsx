import { useEffect, useMemo, useState } from 'react'
import { useSesion } from '../../auth/SesionContext.jsx'
import DialogoConfirmar from '../DialogoConfirmar.jsx'
import AgregarMaterial from './AgregarMaterial.jsx'
import SolicitarPieza from './SolicitarPieza.jsx'
import { fechaHora, numero, pesos } from '../../utils/formato.js'

// Materiales del caso: las piezas que se usarán en la reparación. Cada línea conserva el código,
// el nombre y el precio del momento en que se agregó. Los tres roles las ven y las agregan mientras el caso
// esté abierto; el Técnico también ve el precio dentro del caso. Agregar NO reserva ni descuenta existencias:
// el descuento definitivo se hace al cerrar el caso y se vuelve a validar entonces.
// Aquí también está «Solicitar» (solo el Técnico) y las solicitudes pendientes del caso, en solo lectura.
//  - puedeEditar: viene de GET /casos/:id/gestion (falso en un caso Cerrado o Cancelado).
export default function PestanaMateriales({ casoId, puedeEditar }) {
  const { llamar, usuario } = useSesion()
  const esTecnico = usuario.rol === 'TECNICO' // solo el Técnico solicita; Administrador y Líder registran la pieza
  const [datos, setDatos] = useState({ materiales: [], total: '0' })
  const [carga, setCarga] = useState('cargando') // 'cargando' | 'listo' | 'error'
  const [pendientes, setPendientes] = useState([])
  const [cargaPendientes, setCargaPendientes] = useState('cargando') // 'cargando' | 'listo' | 'error'
  const [version, setVersion] = useState(0) // sube para volver a pedir las listas
  const [agregarAbierto, setAgregarAbierto] = useState(false)
  const [solicitarAbierto, setSolicitarAbierto] = useState(false)
  const [quitando, setQuitando] = useState(null) // la línea que se va a quitar
  const [errorQuitar, setErrorQuitar] = useState('')
  const [procesando, setProcesando] = useState(false)
  const [aviso, setAviso] = useState('')

  // Los materiales y las solicitudes pendientes se piden al abrir el caso y cada vez que cambian. En las recargas no
  // se vuelve a mostrar «Cargando», y si la recarga falla se conserva lo que ya estaba en pantalla.
  useEffect(() => {
    let activo = true // evita actualizar el estado si la pantalla ya se cerró
    llamar(`/api/portal/casos/${casoId}/materiales`)
      .then((respuesta) => {
        if (!activo) return
        setDatos(respuesta)
        setCarga('listo')
      })
      .catch(() => { if (activo) setCarga((previo) => (previo === 'listo' ? previo : 'error')) })

    llamar(`/api/portal/solicitudes-piezas/caso/${casoId}`)
      .then((respuesta) => {
        if (!activo) return
        setPendientes(respuesta.solicitudes)
        setCargaPendientes('listo')
      })
      .catch(() => { if (activo) setCargaPendientes((previo) => (previo === 'listo' ? previo : 'error')) })
    return () => { activo = false }
  }, [llamar, casoId, version])

  const recargar = () => setVersion((v) => v + 1)

  // Cantidad que el caso ya tiene de cada pieza: la ventana la suma a lo que se agrega para advertir del stock
  const enElCaso = useMemo(() => {
    const mapa = new Map()
    for (const m of datos.materiales) mapa.set(m.piezaId, (mapa.get(m.piezaId) ?? 0) + m.cantidad)
    return mapa
  }, [datos.materiales])

  function pedirQuitar(material) {
    setErrorQuitar('')
    setAviso('')
    setQuitando(material)
  }

  // Quitar una línea no toca el inventario: nunca se descontó nada
  async function confirmarQuitar() {
    setProcesando(true) // desactiva el botón: evita quitar dos veces con un doble clic
    setErrorQuitar('')
    try {
      await llamar(`/api/portal/casos/${casoId}/materiales/${quitando.id}`, { metodo: 'DELETE' })
      setAviso(`Se quitó «${quitando.nombre}» de los materiales.`)
      setQuitando(null)
      recargar()
    } catch (error) {
      // 404: ya no existe (otra persona la quitó); 409: el caso se cerró o se canceló
      setErrorQuitar(error.message)
      if (error.estado === 404 || error.estado === 409) recargar()
    } finally {
      setProcesando(false)
    }
  }

  function alSolicitar(mensaje) {
    setSolicitarAbierto(false)
    setAviso(mensaje)
    recargar()
  }

  const { materiales } = datos

  return (
    <div>
      <div className="barra-materiales">
        {puedeEditar && (
          <button type="button" onClick={() => { setAviso(''); setAgregarAbierto(true) }}>Agregar material</button>
        )}
        {/* Solo el Técnico solicita, y solo en casos abiertos */}
        {puedeEditar && esTecnico && (
          <button type="button" onClick={() => { setAviso(''); setSolicitarAbierto(true) }}>Solicitar</button>
        )}
        <button type="button" onClick={recargar}>Actualizar</button>
      </div>
      <p><small>
        Agregar un material no reserva ni descuenta existencias: el inventario se descuenta al cerrar el caso, y si
        entonces no alcanza, el cierre no se completa.
        {puedeEditar && esTecnico && ' Si la pieza que necesita no está en el inventario, use «Solicitar».'}
        {puedeEditar && !esTecnico && ' Si falta una pieza, regístrela directamente en Inventario.'}
        {!puedeEditar && ' Un caso cerrado o cancelado no admite cambios en los materiales.'}
      </small></p>

      {aviso && <div className="exito" role="status">{aviso}</div>}

      {carga === 'cargando' && <p>Cargando materiales…</p>}
      {carga === 'error' && (
        <div className="alerta" role="alert">
          No se pudieron cargar los materiales. <button type="button" onClick={recargar}>Reintentar</button>
        </div>
      )}

      {carga === 'listo' && materiales.length === 0 && (
        <p>Todavía no hay materiales en este caso.{puedeEditar ? ' Use «Agregar material».' : ''}</p>
      )}

      {carga === 'listo' && materiales.length > 0 && (
        <>
          <div className="tabla-contenedor">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Material</th>
                  <th className="num">Cantidad</th>
                  <th className="num">Valor unitario</th>
                  <th className="num">Subtotal</th>
                  <th className="num">Existencias hoy</th>
                  <th>Agregado por</th>
                  {puedeEditar && <th>Acción</th>}
                </tr>
              </thead>
              <tbody>
                {materiales.map((m) => (
                  <tr key={m.id}>
                    <td>{m.codigo ?? '—'}</td>
                    <td>{m.nombre}</td>
                    <td className="num">{numero(m.cantidad)}</td>
                    <td className="num">{pesos(m.precioUnitario)}</td>
                    <td className="num">{pesos(m.subtotal)}</td>
                    <td className="num">
                      {numero(m.existencias)}
                      {/* Texto y no solo color: hoy las existencias no alcanzan para lo que el caso necesita */}
                      {m.existenciasInsuficientes && <small className="advertencia-stock">Insuficientes</small>}
                    </td>
                    <td>{m.agregadoPor}</td>
                    {puedeEditar && (
                      <td>
                        <button type="button" aria-label={`Quitar ${m.nombre}`} onClick={() => pedirQuitar(m)}>Quitar</button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row" colSpan={4}>Total de materiales (sin IVA)</th>
                  <td className="num"><strong>{pesos(datos.total)}</strong></td>
                  <td colSpan={puedeEditar ? 3 : 2} />
                </tr>
              </tfoot>
            </table>
          </div>
          {materiales.some((m) => m.existenciasInsuficientes) && (
            <p><small>
              Las líneas marcadas «Insuficientes» necesitan más unidades de las que hay hoy en el inventario (otros casos
              pudieron tomarlas). Si el Técnico necesita una pieza que no está, puede solicitarla desde el caso.
            </small></p>
          )}
        </>
      )}

      {/* Solicitudes pendientes de este caso: solo lectura. Las eliminan los encargados cuando las atienden. */}
      <h3>Solicitudes de piezas pendientes</h3>
      {cargaPendientes === 'cargando' && <p>Cargando solicitudes…</p>}
      {cargaPendientes === 'error' && (
        <div className="alerta" role="alert">
          No se pudieron cargar las solicitudes. <button type="button" onClick={recargar}>Reintentar</button>
        </div>
      )}
      {cargaPendientes === 'listo' && pendientes.length === 0 && <p>No hay solicitudes pendientes en este caso.</p>}
      {cargaPendientes === 'listo' && pendientes.length > 0 && (
        <>
          <div className="tabla-contenedor">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Pieza</th>
                  <th>Código</th>
                  <th>Detalle</th>
                  <th className="num">Cantidad</th>
                  <th>Solicitada por</th>
                  <th>Fecha y hora</th>
                </tr>
              </thead>
              <tbody>
                {pendientes.map((s) => (
                  <tr key={s.id}>
                    <td>{s.nombre}</td>
                    <td>{s.codigo ?? '—'}</td>
                    <td className="texto-libre">{s.detalle ?? '—'}</td>
                    <td className="num">{numero(s.cantidad)}</td>
                    <td>{s.tecnico}</td>
                    <td>{fechaHora(s.fecha)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p><small>
            Cuando los encargados registren la pieza en el inventario, lo avisarán en las Notas del caso y podrá
            agregarla desde «Agregar material». La solicitud desaparece de esta lista cuando la eliminan.
          </small></p>
        </>
      )}

      <AgregarMaterial abierto={agregarAbierto} casoId={casoId} enElCaso={enElCaso}
        onCerrar={() => setAgregarAbierto(false)} onAgregado={recargar} />

      <SolicitarPieza abierto={solicitarAbierto} casoId={casoId}
        onCerrar={() => setSolicitarAbierto(false)} onCreada={alSolicitar} />

      <DialogoConfirmar
        abierto={quitando !== null}
        titulo="Quitar material"
        error={errorQuitar}
        enviando={procesando}
        textoConfirmar="Quitar"
        onConfirmar={confirmarQuitar}
        onCancelar={() => { if (!procesando) setQuitando(null) }}
      >
        <p>¿Quitar «{quitando?.nombre}» de los materiales del caso?</p>
        <p>El inventario no cambia: nunca se descontó nada.</p>
      </DialogoConfirmar>
    </div>
  )
}