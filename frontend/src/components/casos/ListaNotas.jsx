import { useState } from 'react'
import { useSesion } from '../../auth/SesionContext.jsx'
import { fechaHora, numero } from '../../utils/formato.js'

const LIMITE = 2000

// Lista de entradas con autor y fecha, y formulario para agregar otra. Sirve para «Lo realizado» (ruta «realizado»,
// los tres roles) y para las notas internas de certificación (ruta «notas-certificacion», Administrador y Líder).
// Las entradas son un HISTORIAL: no se editan ni se eliminan. Lo más reciente va primero.
//  - entradas: [{ id, texto, autor, fecha }]. puedeAgregar: viene de GET /casos/:id/gestion.
//  - idCampo: id único del cuadro de texto. onAgregada(mensaje): se llama al agregar.
export default function ListaNotas({ casoId, ruta, entradas, puedeAgregar, etiqueta, vacio, sinPermiso, idCampo, onAgregada }) {
  const { llamar } = useSesion()
  const [texto, setTexto] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function agregar(e) {
    e.preventDefault()
    const limpio = texto.trim()
    if (!limpio) {
      setError('Escriba el texto de la entrada')
      return
    }
    setError('')
    setEnviando(true) // desactiva el botón: evita agregar dos entradas con un doble clic
    try {
      await llamar(`/api/portal/casos/${casoId}/${ruta}`, { metodo: 'POST', cuerpo: { texto: limpio } })
      setTexto('')
      onAgregada('La entrada fue agregada.')
    } catch (e2) {
      // 409: el caso se cerró o se canceló, o se llegó al máximo de entradas. Lo escrito se conserva.
      setError(e2.errores?.length > 0 ? e2.errores.join('. ') : e2.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div>
      {entradas.length === 0 && <p>{vacio}</p>}
      {entradas.length > 0 && (
        <ol className="notas">
          {entradas.map((n) => (
            <li key={n.id}>
              <strong>{n.autor}</strong> · <time dateTime={n.fecha}>{fechaHora(n.fecha)}</time>
              <p className="texto-libre">{n.texto}</p>
            </li>
          ))}
        </ol>
      )}

      {puedeAgregar ? (
        <form noValidate onSubmit={agregar} className="form-nota">
          <label htmlFor={idCampo}>{etiqueta}</label>
          <textarea id={idCampo} rows={3} maxLength={LIMITE} value={texto} onChange={(e) => setTexto(e.target.value)}
            aria-invalid={Boolean(error)} />
          <small className="ayuda">
            {numero(texto.length)} de {numero(LIMITE)} caracteres. Las entradas no se pueden editar ni eliminar.
          </small>
          {error && <small className="error" role="alert">{error}</small>}
          <div className="acciones">
            <button type="submit" disabled={enviando}>{enviando ? 'Agregando…' : 'Agregar'}</button>
          </div>
        </form>
      ) : (
        sinPermiso && <p><small>{sinPermiso}</small></p>
      )}
    </div>
  )
}