import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useSesion } from '../auth/SesionContext.jsx'
import DialogoConfirmar from '../components/DialogoConfirmar.jsx'
import PestanasInventario from '../components/PestanasInventario.jsx'
import { fechaHora, numero } from '../utils/formato.js'

// Inventario a Solicitudes: solo el Administrador y el Técnico Líder. Muestra las piezas que los
// técnicos necesitan y que todavía no están en el inventario. Flujo: se registra la pieza en Inventario, se avisa en
// las Notas del caso y se ELIMINA la solicitud. Eliminar es definitivo, sin estados ni historial, y NO toca la pieza
// del inventario ni los materiales del caso. Esto es comodidad de interfaz: los permisos reales los aplica el backend.
export default function SolicitudesPiezas() {
  const { llamar } = useSesion()
  const [pagina, setPagina] = useState(1)
  const [datos, setDatos] = useState(null)
  const [carga, setCarga] = useState('cargando') // 'cargando' | 'listo' | 'error'
  const [version, setVersion] = useState(0) // sube para volver a pedir la lista
  const [aviso, setAviso] = useState('')
  const [eliminando, setEliminando] = useState(null) // la solicitud que se va a eliminar
  const [errorEliminar, setErrorEliminar] = useState('')
  const [procesando, setProcesando] = useState(false)

  // La lista se pide al abrir la pantalla y cada vez que cambia la página o sube 'version'. En las recargas no se
  // vuelve a mostrar «Cargando», y si la recarga falla se conserva lo que ya estaba en pantalla.
  useEffect(() => {
    let activo = true // evita actualizar el estado si la pantalla ya se cerró
    llamar(`/api/portal/solicitudes-piezas?pagina=${pagina}`)
      .then((respuesta) => {
        if (!activo) return
        // Si la página quedó vacía (se eliminó la última fila de la última página), se vuelve a la última que exista
        if (respuesta.solicitudes.length === 0 && pagina > 1) {
          setPagina(respuesta.totalPaginas)
          return
        }
        setDatos(respuesta)
        setCarga('listo')
      })
      .catch(() => { if (activo) setCarga((previo) => (previo === 'listo' ? previo : 'error')) })
    return () => { activo = false }
  }, [llamar, pagina, version])

  function pedirEliminar(solicitud) {
    setErrorEliminar('')
    setAviso('')
    setEliminando(solicitud)
  }

  async function confirmarEliminar() {
    setProcesando(true) // desactiva el botón: evita eliminar dos veces con un doble clic
    setErrorEliminar('')
    try {
      await llamar(`/api/portal/solicitudes-piezas/${eliminando.id}`, { metodo: 'DELETE' })
      setAviso(`Se eliminó la solicitud de «${eliminando.nombre}».`)
      setEliminando(null)
      setVersion((v) => v + 1)
    } catch (error) {
      // 404: ya no existe (otra persona la eliminó). La lista de fondo se actualiza.
      setErrorEliminar(error.message)
      if (error.estado === 404) setVersion((v) => v + 1)
    } finally {
      setProcesando(false)
    }
  }

  return (
    <section>
      <h1>Inventario</h1>
      <PestanasInventario />

      <h2>Solicitudes de piezas</h2>
      <p>
        Piezas que los técnicos necesitan y que todavía no están en el inventario. Registre la pieza en el inventario,
        avise en las Notas del caso que ya está disponible y elimine la solicitud.
      </p>

      <div className="barra-listado">
        <Link to="/inventario/nueva" className="boton-enlace">Registrar una pieza</Link>
      </div>

      {aviso && <div className="exito" role="status">{aviso}</div>}

      {carga === 'cargando' && <p>Cargando solicitudes…</p>}

      {carga === 'error' && (
        <div className="alerta" role="alert">
          No se pudieron cargar las solicitudes.{' '}
          <button type="button" onClick={() => setVersion((v) => v + 1)}>Reintentar</button>
        </div>
      )}

      {carga === 'listo' && datos.solicitudes.length === 0 && <p>No hay solicitudes pendientes.</p>}

      {carga === 'listo' && datos.solicitudes.length > 0 && (
        <>
          <p>{numero(datos.total)} {datos.total === 1 ? 'solicitud' : 'solicitudes'}</p>

          <div className="tabla-contenedor">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Pieza</th>
                  <th>Código</th>
                  <th>Detalle</th>
                  <th className="num">Cantidad</th>
                  <th>Caso</th>
                  <th>Técnico</th>
                  <th>Fecha y hora</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {datos.solicitudes.map((s) => (
                  <tr key={s.id}>
                    <td>{s.nombre}</td>
                    <td>{s.codigo ?? '—'}</td>
                    <td className="texto-libre">{s.detalle ?? '—'}</td>
                    <td className="num">{numero(s.cantidad)}</td>
                    {/* El caso se muestra aunque ya esté cerrado; el enlace abre su pestaña */}
                    <td><Link to={`/casos/${s.caso.id}`}><strong>{s.caso.codigo}</strong></Link></td>
                    <td>{s.tecnico}</td>
                    <td>{fechaHora(s.fecha)}</td>
                    <td>
                      <button type="button" aria-label={`Eliminar la solicitud de ${s.nombre}`}
                        onClick={() => pedirEliminar(s)}>Eliminar</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {datos.totalPaginas > 1 && (
            <nav aria-label="Paginación" className="paginacion">
              <button type="button" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
              <span>Página {datos.pagina} de {datos.totalPaginas}</span>
              <button type="button" disabled={pagina >= datos.totalPaginas} onClick={() => setPagina(pagina + 1)}>Siguiente</button>
            </nav>
          )}
        </>
      )}

      <DialogoConfirmar
        abierto={eliminando !== null}
        titulo="Eliminar solicitud"
        error={errorEliminar}
        enviando={procesando}
        textoConfirmar="Eliminar"
        onConfirmar={confirmarEliminar}
        onCancelar={() => { if (!procesando) setEliminando(null) }}
      >
        <p>
          ¿Eliminar la solicitud de «{eliminando?.nombre}» ({eliminando ? numero(eliminando.cantidad) : ''}{' '}
          {eliminando?.cantidad === 1 ? 'unidad' : 'unidades'}) del caso {eliminando?.caso.codigo}?
        </p>
        <p>La eliminación es definitiva y no deja registro. No elimina la pieza del inventario ni los materiales del caso.</p>
      </DialogoConfirmar>
    </section>
  )
}