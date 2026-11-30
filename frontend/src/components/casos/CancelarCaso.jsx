import { useEffect, useRef, useState } from 'react'
import { useSesion } from '../../auth/SesionContext.jsx'

// Cuadro «Cancelar caso»: el campo «Motivo» (obligatorio), la casilla «Notificar al cliente» y el botón
// «Cancelar caso». Cualquier usuario cancela desde cualquier estado abierto. Un caso cancelado no se reabre, y la
// cancelación queda en el Feed con el estado que tenía el caso. Si el cliente no tiene correo, no hay a quién avisar.
//  - clienteTieneCorreo: para habilitar la casilla. onCancelado(respuesta): se llama al cancelar. onCerrar(): cierra
//    el cuadro sin cancelar.
export default function CancelarCaso({ abierto, casoId, clienteTieneCorreo, onCerrar, onCancelado }) {
  const { llamar } = useSesion()
  const dialogo = useRef(null)
  const campoMotivo = useRef(null)
  const [motivo, setMotivo] = useState('')
  const [notificar, setNotificar] = useState(false)
  const [errorMotivo, setErrorMotivo] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  // Se abre y se cierra según 'abierto'. Al abrir se limpia el formulario y el foco pasa al motivo.
  useEffect(() => {
    const elemento = dialogo.current
    if (!elemento) return
    if (abierto && !elemento.open) {
      setMotivo('')
      setNotificar(false)
      setErrorMotivo('')
      setError('')
      elemento.showModal()
      campoMotivo.current?.focus()
    }
    if (!abierto && elemento.open) elemento.close()
  }, [abierto])

  async function cancelar() {
    const limpio = motivo.trim().replace(/\s+/g, ' ')
    if (limpio.length < 3) {
      setErrorMotivo(limpio ? 'El motivo debe tener al menos 3 caracteres' : 'El motivo es obligatorio')
      return
    }
    setErrorMotivo('')
    setEnviando(true) // desactiva el botón: evita cancelar dos veces con un doble clic
    setError('')
    try {
      const respuesta = await llamar(`/api/portal/casos/${casoId}/cancelar`, {
        metodo: 'POST',
        cuerpo: { motivo: limpio, notificarCliente: notificar && clienteTieneCorreo },
      })
      onCancelado(respuesta)
    } catch (e) {
      // 409: el caso ya está cerrado o cancelado (alguien se adelantó). El motivo escrito se conserva.
      setError(e.errores?.length > 0 ? e.errores.join('. ') : e.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <dialog ref={dialogo} className="dialogo-cancelar" aria-labelledby="titulo-cancelar"
      // Esc cierra el cuadro, salvo mientras se envía
      onCancel={(e) => { e.preventDefault(); if (!enviando) onCerrar() }}>
      <h2 id="titulo-cancelar">Cancelar caso</h2>
      <p>Un caso cancelado no se puede reabrir. No se genera factura ni se descuenta inventario.</p>

      <div className="campo">
        <label htmlFor="motivo-cancelacion">Motivo *</label>
        <textarea id="motivo-cancelacion" ref={campoMotivo} rows={4} maxLength={500} value={motivo}
          onChange={(e) => setMotivo(e.target.value)} aria-invalid={Boolean(errorMotivo)} />
        <small className="ayuda">{motivo.length} de 500 caracteres</small>
        {errorMotivo && <small className="error" role="alert">{errorMotivo}</small>}
      </div>

      <div className="campo">
        <label htmlFor="notificar-cancelacion">
          <input id="notificar-cancelacion" type="checkbox" checked={notificar && clienteTieneCorreo}
            disabled={!clienteTieneCorreo || enviando} onChange={(e) => setNotificar(e.target.checked)} />
          {' '}Notificar al cliente
        </label>
        <small className="ayuda">
          {clienteTieneCorreo
            ? 'Se le enviará un correo que dice solo que el proceso fue cancelado y que puede pasar por su equipo.'
            : 'El cliente no tiene correo registrado: no se le puede avisar.'}
        </small>
      </div>

      {error && <div className="alerta" role="alert">{error}</div>}

      <div className="acciones">
        <button type="button" onClick={onCerrar} disabled={enviando}>Volver</button>
        <button type="button" onClick={cancelar} disabled={enviando}>{enviando ? 'Cancelando…' : 'Cancelar caso'}</button>
      </div>
    </dialog>
  )
}