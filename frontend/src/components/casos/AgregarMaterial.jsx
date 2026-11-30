import { useCallback, useEffect, useRef, useState } from 'react'
import { useSesion } from '../../auth/SesionContext.jsx'
import { LIMITE_CANTIDAD } from '../../constants/cotizaciones.js'
import { aCentavos, cantidadValida, deCentavos } from '../../utils/importes.js'
import { numero, pesos } from '../../utils/formato.js'

// Ventana «Agregar material». Se busca entre las piezas del inventario ACTIVO, se indica la cantidad
// y se agrega. Cada fila muestra el valor unitario, las existencias y el subtotal. NO replica el módulo Inventario.
// Si la cantidad (sumada a lo que el caso ya tiene de esa pieza) supera las existencias, se ADVIERTE, pero no se
// bloquea: nada se reserva ni se descuenta al agregar. La ventana queda abierta para agregar varias piezas.
//  - enElCaso: Map(piezaId -> cantidad que el caso ya tiene). onAgregado(): se llama tras cada pieza agregada.
export default function AgregarMaterial({ abierto, casoId, enElCaso, onCerrar, onAgregado }) {
  const { llamar } = useSesion()
  const dialogo = useRef(null)
  const buscador = useRef(null)
  const turno = useRef(0) // descarta respuestas atrasadas
  const ultima = useRef('') // la última búsqueda, para refrescar los precios tras un conflicto

  const [texto, setTexto] = useState('')
  const [estado, setEstado] = useState('buscando') // 'buscando' | 'listo' | 'error'
  const [resultado, setResultado] = useState({ piezas: [], total: 0, busqueda: '' })
  const [cantidades, setCantidades] = useState({}) // cantidad escrita por pieza (id -> texto)
  const [agregando, setAgregando] = useState(null) // id de la pieza que se está agregando
  const [mensaje, setMensaje] = useState(null) // { tipo: 'exito' | 'error', texto }

  const buscar = useCallback(async (busqueda) => {
    const miTurno = ++turno.current
    ultima.current = busqueda
    setEstado('buscando')
    try {
      const consulta = new URLSearchParams()
      if (busqueda) consulta.set('busqueda', busqueda)
      const respuesta = await llamar(`/api/portal/casos/piezas?${consulta}`)
      if (miTurno !== turno.current) return
      setResultado({ ...respuesta, busqueda })
      setEstado('listo')
    } catch {
      if (miTurno === turno.current) setEstado('error')
    }
  }, [llamar])

  // Se abre y se cierra según 'abierto'. Al abrir se limpia todo, se listan las primeras piezas y el foco pasa al
  // buscador.
  useEffect(() => {
    const elemento = dialogo.current
    if (!elemento) return
    if (abierto && !elemento.open) {
      setTexto('')
      setCantidades({})
      setMensaje(null)
      elemento.showModal()
      buscador.current?.focus()
      buscar('')
    }
    if (!abierto && elemento.open) elemento.close()
  }, [abierto, buscar])

  // Es su propio <form>: un Enter aquí busca piezas y no agrega nada
  function alBuscar(e) {
    e.preventDefault()
    setMensaje(null)
    buscar(texto.trim().replace(/\s+/g, ' '))
  }

  async function agregar(pieza) {
    const cantidad = cantidades[pieza.id] ?? '1'
    if (!cantidadValida(cantidad)) {
      setMensaje({ tipo: 'error', texto: `La cantidad debe ser un entero entre 1 y ${numero(LIMITE_CANTIDAD)}.` })
      return
    }
    setAgregando(pieza.id) // desactiva los botones: evita agregar dos veces con un doble clic
    setMensaje(null)
    try {
      const respuesta = await llamar(`/api/portal/casos/${casoId}/materiales`, {
        metodo: 'POST',
        cuerpo: { piezaId: pieza.id, cantidad: Number(cantidad), precioUnitario: pieza.precioUnitario },
      })
      setCantidades((previo) => ({ ...previo, [pieza.id]: '1' }))
      const advertencia = respuesta.advertencia
        ? ` Atención: el caso necesita ${numero(respuesta.advertencia.solicitadas)} unidades y hay ${numero(respuesta.advertencia.existencias)} en el inventario. Se agregó igual: no se reserva ni se descuenta nada.`
        : ''
      setMensaje({ tipo: 'exito', texto: `Se agregó «${pieza.nombre}».${advertencia}` })
      onAgregado()
    } catch (error) {
      setMensaje({ tipo: 'error', texto: error.errores?.length > 0 ? error.errores.join('. ') : error.message })
      // 409: el precio cambió o la pieza ya no está disponible. Se vuelve a pedir la lista para ver lo vigente.
      if (error.estado === 409) buscar(ultima.current)
    } finally {
      setAgregando(null)
    }
  }

  return (
    <dialog ref={dialogo} className="dialogo-materiales" aria-labelledby="titulo-agregar-material"
      // Esc cierra la ventana, salvo mientras se agrega
      onCancel={(e) => { e.preventDefault(); if (agregando === null) onCerrar() }}>
      <div className="dialogo-cabecera">
        <h2 id="titulo-agregar-material">Agregar material</h2>
        <button type="button" aria-label="Cerrar" onClick={onCerrar} disabled={agregando !== null}>✕</button>
      </div>

      <form onSubmit={alBuscar} className="buscador" role="search">
        <label htmlFor="buscar-material">Buscar pieza por nombre o código</label>
        <input id="buscar-material" ref={buscador} type="search" value={texto} maxLength={60} autoComplete="off"
          onChange={(e) => setTexto(e.target.value)} />
        <button type="submit" disabled={estado === 'buscando'}>{estado === 'buscando' ? 'Buscando…' : 'Buscar'}</button>
      </form>
      <p><small>Las existencias son las de este momento. Agregar un material no las reserva ni las descuenta: el descuento se hace al cerrar el caso.</small></p>

      {mensaje && (
        <div className={mensaje.tipo === 'exito' ? 'exito' : 'alerta'} role={mensaje.tipo === 'exito' ? 'status' : 'alert'}>
          {mensaje.texto}
        </div>
      )}

      {estado === 'error' && (
        <div className="alerta" role="alert">
          No se pudieron buscar las piezas. <button type="button" onClick={() => buscar(ultima.current)}>Reintentar</button>
        </div>
      )}

      {estado === 'listo' && resultado.piezas.length === 0 && (
        <p>{resultado.busqueda ? `No hay piezas que coincidan con «${resultado.busqueda}».` : 'Todavía no hay piezas en el inventario.'}</p>
      )}

      {resultado.piezas.length > 0 && (
        <>
          <div className="tabla-contenedor">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Pieza</th>
                  <th className="num">Valor unitario</th>
                  <th className="num">Existencias</th>
                  <th>Cantidad</th>
                  <th className="num">Subtotal</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {resultado.piezas.map((p) => {
                  const cantidad = cantidades[p.id] ?? '1'
                  const valida = cantidadValida(cantidad)
                  const yaEnElCaso = enElCaso.get(p.id) ?? 0
                  // El mismo cálculo que hace el servidor: lo que el caso ya tiene de esta pieza, más lo que se agrega
                  const necesarias = yaEnElCaso + (valida ? Number(cantidad) : 0)
                  const insuficientes = valida && necesarias > p.existencias
                  return (
                    <tr key={p.id}>
                      <td>{p.codigo ?? '—'}</td>
                      <td>
                        {p.nombre}
                        {insuficientes && (
                          <small className="advertencia-stock">
                            {p.existencias === 0
                              ? 'Sin existencias.'
                              : `El caso necesitaría ${numero(necesarias)} y hay ${numero(p.existencias)}.`}
                            {' '}Puede agregarla igual.
                          </small>
                        )}
                      </td>
                      <td className="num">{pesos(p.precioUnitario)}</td>
                      <td className="num">{numero(p.existencias)}</td>
                      <td>
                        <input type="text" inputMode="numeric" maxLength={5} className="cantidad"
                          aria-label={`Cantidad de ${p.nombre}`} aria-invalid={!valida} value={cantidad}
                          onChange={(e) => setCantidades((previo) => ({ ...previo, [p.id]: e.target.value.replace(/\D/g, '') }))} />
                      </td>
                      <td className="num">{valida ? pesos(deCentavos(aCentavos(p.precioUnitario) * BigInt(cantidad))) : '—'}</td>
                      <td>
                        <button type="button" aria-label={`Agregar ${p.nombre}`} disabled={agregando !== null}
                          onClick={() => agregar(p)}>
                          {agregando === p.id ? 'Agregando…' : 'Agregar'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {resultado.total > resultado.piezas.length && (
            <p><small>Hay {numero(resultado.total)} piezas que coinciden; se muestran las primeras {resultado.piezas.length}. Afine la búsqueda.</small></p>
          )}
        </>
      )}

      <div className="acciones">
        <button type="button" onClick={onCerrar} disabled={agregando !== null}>Cerrar</button>
      </div>
    </dialog>
  )
}