import { useEffect, useRef, useState } from 'react'
import { useSesion } from '../../auth/SesionContext.jsx'

// Quita tildes y mayúsculas para buscar: «José» coincide con «jose»
const simple = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

// Cuadro «Cambiar propietario», para uno o varios casos. Se busca un usuario y se elige: la
// asignación es INMEDIATA, sin confirmación. También se puede devolver el caso a «Sistema». La operación es todo
// o nada: si un caso no cumple las condiciones, no cambia ninguno y el mensaje del backend aparece aquí mismo.
//  - casoIds: los casos a cambiar. propietarios: [{ id, nombre, eliminado }] de /casos/filtros.
//  - onCambiado(respuesta): se llama cuando el cambio se hizo. onCerrar(): cierra el cuadro sin cambiar nada.
export default function CambiarPropietario({ abierto, casoIds, propietarios, onCerrar, onCambiado }) {
  const { llamar } = useSesion()
  const dialogo = useRef(null)
  const buscador = useRef(null)
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  // Se abre y se cierra según 'abierto'. Al abrir se limpia la búsqueda y el foco pasa al buscador.
  useEffect(() => {
    const elemento = dialogo.current
    if (!elemento) return
    if (abierto && !elemento.open) {
      setTexto('')
      setError('')
      elemento.showModal()
      buscador.current?.focus()
    }
    if (!abierto && elemento.open) elemento.close()
  }, [abierto])

  async function elegir(propietarioId) {
    setEnviando(true) // desactiva la lista: evita enviar dos veces con un doble clic
    setError('')
    try {
      const respuesta = await llamar('/api/portal/casos/propietario', {
        metodo: 'POST',
        cuerpo: { casoIds, propietarioId }, // null = devolver a «Sistema»
      })
      onCambiado(respuesta)
    } catch (e) {
      // 409: un caso no cumple las condiciones (el mensaje dice cuáles quitar) o el usuario ya no está disponible
      setError(e.errores?.length > 0 ? e.errores.join('. ') : e.message)
    } finally {
      setEnviando(false)
    }
  }

  const buscado = simple(texto.trim())
  // Solo se pueden elegir usuarios activos; los eliminados solo sirven para filtrar casos antiguos
  const visibles = propietarios.filter((p) => !p.eliminado && simple(p.nombre).includes(buscado))
  const mostrarSistema = !buscado || simple('Sistema').includes(buscado)
  const titulo = casoIds.length === 1 ? 'Cambiar propietario del caso' : `Cambiar propietario de ${casoIds.length} casos`

  return (
    <dialog ref={dialogo} className="dialogo-propietario" aria-labelledby="titulo-propietario"
      // Esc cierra el cuadro, salvo mientras se envía
      onCancel={(e) => { e.preventDefault(); if (!enviando) onCerrar() }}>
      <div className="dialogo-cabecera">
        <h2 id="titulo-propietario">{titulo}</h2>
        <button type="button" aria-label="Cerrar" onClick={onCerrar} disabled={enviando}>✕</button>
      </div>

      <label htmlFor="buscar-propietario">Buscar usuario</label>
      <input id="buscar-propietario" ref={buscador} type="search" value={texto} autoComplete="off" maxLength={60}
        onChange={(e) => setTexto(e.target.value)} />
      <p><small>Al elegir un usuario, el cambio se aplica de inmediato.</small></p>

      {error && <div className="alerta" role="alert">{error}</div>}

      <ul className="lista-propietarios">
        {mostrarSistema && (
          <li><button type="button" disabled={enviando} onClick={() => elegir(null)}>Sistema (sin técnico)</button></li>
        )}
        {visibles.map((p) => (
          <li key={p.id}><button type="button" disabled={enviando} onClick={() => elegir(p.id)}>{p.nombre}</button></li>
        ))}
        {!mostrarSistema && visibles.length === 0 && <li className="sin-resultados">No hay usuarios que coincidan.</li>}
      </ul>
    </dialog>
  )
}