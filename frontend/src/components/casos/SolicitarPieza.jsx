import { useEffect, useRef, useState } from 'react'
import Campo from '../Campo.jsx'
import { useSesion } from '../../auth/SesionContext.jsx'
import { LIMITE_CANTIDAD } from '../../constants/cotizaciones.js'
import { cantidadValida } from '../../utils/importes.js'
import { numero } from '../../utils/formato.js'

const INICIAL = { nombrePieza: '', codigoPieza: '', detallePieza: '', cantidadPieza: '1' }
const LIMITE_DETALLE = 500

// Ventana «Solicitar»: el Técnico pide una pieza que TODAVÍA NO EXISTE en el inventario. La solicitud
// no se vincula a ninguna pieza ni tiene estados. Datos: nombre (obligatorio), código (opcional), detalle (opcional:
// medidas, dimensiones u otras características) y cantidad. Los nombres de los campos son propios (…Pieza) para no
// chocar con los ids de otros formularios de la misma pantalla.
//  - onCreada(mensaje): se llama al registrar la solicitud. onCerrar(): cierra sin enviar.
export default function SolicitarPieza({ abierto, casoId, onCerrar, onCreada }) {
  const { llamar } = useSesion()
  const dialogo = useRef(null)
  const [datos, setDatos] = useState(INICIAL)
  const [errores, setErrores] = useState({})
  const [errorServidor, setErrorServidor] = useState([])
  const [enviando, setEnviando] = useState(false)

  // Se abre y se cierra según 'abierto'. Al abrir se limpia el formulario y el foco pasa al nombre.
  useEffect(() => {
    const elemento = dialogo.current
    if (!elemento) return
    if (abierto && !elemento.open) {
      setDatos(INICIAL)
      setErrores({})
      setErrorServidor([])
      elemento.showModal()
      elemento.querySelector('#campo-nombrePieza')?.focus()
    }
    if (!abierto && elemento.open) elemento.close()
  }, [abierto])

  const cambiar = (e) => setDatos((previo) => ({ ...previo, [e.target.name]: e.target.value }))
  const soloDigitos = (e) => setDatos((previo) => ({ ...previo, cantidadPieza: e.target.value.replace(/\D/g, '') }))

  async function enviar(e) {
    e.preventDefault()
    const nombre = datos.nombrePieza.trim().replace(/\s+/g, ' ')
    const encontrados = {}
    if (!nombre) encontrados.nombrePieza = 'Este campo es obligatorio'
    if (!cantidadValida(datos.cantidadPieza)) {
      encontrados.cantidadPieza = `La cantidad debe ser un entero entre 1 y ${numero(LIMITE_CANTIDAD)}`
    }
    setErrores(encontrados)
    if (Object.keys(encontrados).length > 0) return

    setEnviando(true) // desactiva el botón: evita enviar dos solicitudes con un doble clic
    setErrorServidor([])
    try {
      await llamar('/api/portal/solicitudes-piezas', {
        metodo: 'POST',
        cuerpo: {
          casoId: Number(casoId),
          nombre,
          codigo: datos.codigoPieza,
          detalle: datos.detallePieza,
          cantidad: Number(datos.cantidadPieza),
        },
      })
      onCreada(`La solicitud de «${nombre}» fue registrada. Los encargados la verán en Inventario → Solicitudes.`)
    } catch (error) {
      // 409: el caso se cerró o se canceló, o se llegó al máximo de solicitudes. Lo escrito se conserva.
      setErrorServidor(error.errores?.length > 0 ? error.errores : [error.message])
    } finally {
      setEnviando(false)
    }
  }

  return (
    <dialog ref={dialogo} className="dialogo-solicitar" aria-labelledby="titulo-solicitar"
      // Esc cierra la ventana, salvo mientras se envía
      onCancel={(e) => { e.preventDefault(); if (!enviando) onCerrar() }}>
      <h2 id="titulo-solicitar">Solicitar una pieza</h2>
      <p>Use esta solicitud para una pieza que todavía no está en el inventario. Los encargados la registrarán y se lo avisarán en las Notas del caso.</p>

      <form noValidate onSubmit={enviar}>
        <Campo etiqueta="Nombre de la pieza" nombre="nombrePieza" valor={datos.nombrePieza} onCambio={cambiar}
          maxLength={80} autoComplete="off" error={errores.nombrePieza} />
        <Campo etiqueta="Código" nombre="codigoPieza" valor={datos.codigoPieza} onCambio={cambiar}
          requerido={false} maxLength={40} autoComplete="off" ayuda="Si la pieza tiene uno." />
        <Campo etiqueta="Detalle" nombre="detallePieza" multilinea valor={datos.detallePieza} onCambio={cambiar}
          requerido={false} maxLength={LIMITE_DETALLE}
          ayuda={`Medidas, dimensiones u otras características que ayuden a identificarla. ${numero(datos.detallePieza.length)} de ${LIMITE_DETALLE} caracteres.`} />
        <Campo etiqueta="Cantidad" nombre="cantidadPieza" valor={datos.cantidadPieza} onCambio={soloDigitos}
          inputMode="numeric" maxLength={5} autoComplete="off" error={errores.cantidadPieza} />

        {errorServidor.length > 0 && (
          <div className="alerta" role="alert"><ul>{errorServidor.map((m) => <li key={m}>{m}</li>)}</ul></div>
        )}
        <div className="acciones">
          <button type="button" onClick={onCerrar} disabled={enviando}>Volver</button>
          <button type="submit" disabled={enviando}>{enviando ? 'Enviando…' : 'Solicitar'}</button>
        </div>
      </form>
    </dialog>
  )
}