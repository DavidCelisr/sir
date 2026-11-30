import { useState } from 'react'
import Campo from '../Campo.jsx'
import { useSesion } from '../../auth/SesionContext.jsx'
import { numero } from '../../utils/formato.js'

const LIMITE_DIAGNOSTICO = 2000

// Serial del equipo (S/N) y diagnóstico. Los tres roles los editan en casos abiertos
// (puedeEditar viene de GET /casos/:id/gestion). El serial es obligatorio solo en un caso creado SIN cotización; en
// uno creado desde cotización puede quedar vacío y no impide cambiar de estado. Los dos datos se envían juntos, para
// que guardar uno no borre el otro. Gana la última escritura (pendiente: aviso de edición simultánea).
export default function SeccionDetalles({ caso, puedeEditar, onGuardado }) {
  const { llamar } = useSesion()
  const serialObligatorio = caso.origen === 'PLATAFORMA'
  const [editando, setEditando] = useState(false)
  const [datos, setDatos] = useState({ serial: '', diagnostico: '' })
  const [errores, setErrores] = useState({})
  const [errorServidor, setErrorServidor] = useState([])
  const [enviando, setEnviando] = useState(false)

  function abrir() {
    setDatos({ serial: caso.serial ?? '', diagnostico: caso.diagnostico ?? '' })
    setErrores({})
    setErrorServidor([])
    setEditando(true)
  }

  const cambiar = (e) => setDatos((previo) => ({ ...previo, [e.target.name]: e.target.value }))

  async function guardar(e) {
    e.preventDefault()
    const serial = datos.serial.trim().replace(/\s+/g, ' ')
    const encontrados = {}
    if (!serial && serialObligatorio) encontrados.serial = 'Este campo es obligatorio'
    else if (serial && (serial.length < 3 || serial.length > 60)) encontrados.serial = 'Debe tener de 3 a 60 caracteres'
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0) return

    setEnviando(true) // desactiva el botón: evita guardar dos veces con un doble clic
    setErrorServidor([])
    try {
      await llamar(`/api/portal/casos/${caso.id}/detalles`, {
        metodo: 'PATCH',
        cuerpo: { diagnostico: datos.diagnostico, serial },
      })
      setEditando(false)
      onGuardado('Los detalles del caso fueron guardados.')
    } catch (error) {
      // 409: el caso se cerró o se canceló mientras se editaba. Lo escrito se conserva.
      setErrorServidor(error.errores?.length > 0 ? error.errores : [error.message])
    } finally {
      setEnviando(false)
    }
  }

  if (!editando) {
    return (
      <>
        <dl className="info-cuenta">
          <dt>Serial del equipo (S/N)</dt>
          <dd>
            {caso.serial ?? 'Pendiente de registrar'}
            {!caso.serial && (
              <small className="detalle-linea">Se puede registrar en cualquier momento; su ausencia no impide cambiar de estado.</small>
            )}
          </dd>
          <dt>Diagnóstico</dt>
          <dd className="texto-libre">{caso.diagnostico ?? 'Sin diagnóstico registrado'}</dd>
        </dl>
        {puedeEditar && <div className="acciones"><button type="button" onClick={abrir}>Editar serial y diagnóstico</button></div>}
      </>
    )
  }

  return (
    <form noValidate onSubmit={guardar}>
      <Campo etiqueta="Serial del equipo (S/N)" nombre="serial" valor={datos.serial} onCambio={cambiar}
        requerido={serialObligatorio} maxLength={60} autoComplete="off"
        ayuda={serialObligatorio ? 'Obligatorio en un caso creado sin cotización.' : 'Puede dejarse vacío.'}
        error={errores.serial} />
      <Campo etiqueta="Diagnóstico" nombre="diagnostico" multilinea requerido={false} valor={datos.diagnostico}
        onCambio={cambiar} maxLength={LIMITE_DIAGNOSTICO}
        ayuda={`${numero(datos.diagnostico.length)} de ${numero(LIMITE_DIAGNOSTICO)} caracteres`} />

      {errorServidor.length > 0 && (
        <div className="alerta" role="alert"><ul>{errorServidor.map((m) => <li key={m}>{m}</li>)}</ul></div>
      )}
      <div className="acciones">
        <button type="button" onClick={() => setEditando(false)} disabled={enviando}>Cancelar</button>
        <button type="submit" disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar cambios'}</button>
      </div>
    </form>
  )
}