import { useCallback, useEffect, useRef, useState } from 'react'
import { useSesion } from '../../auth/SesionContext.jsx'
import { ETIQUETAS_TIPO_LINEA } from '../../constants/cotizaciones.js'
import { numero, pesos } from '../../utils/formato.js'

// Resumen y confirmación del cierre. Muestra lo que se cobra (materiales y servicios), el
// subtotal, el IVA y el total, y los BLOQUEOS que hoy impedirían cerrar (no ser el propietario, falta de certificación,
// caso sin líneas, existencias insuficientes). Todo lo calcula el servidor. Al confirmar, el servidor cierra el caso,
// genera la factura inmutable y descuenta el inventario en UNA transacción: si algo falla, no cambia nada.
//  - onCerrado(respuesta): se llama al cerrar. onCerrar(): cierra el cuadro sin cerrar el caso.
export default function ModalCierre({ abierto, casoId, onCerrar, onCerrado }) {
  const { llamar } = useSesion()
  const dialogo = useRef(null)
  const [resumen, setResumen] = useState(null)
  const [carga, setCarga] = useState('cargando') // 'cargando' | 'listo' | 'error'
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  // Si la recarga falla, se conserva el último resumen recibido
  const cargar = useCallback(async () => {
    try {
      setResumen(await llamar(`/api/portal/casos/${casoId}/cierre`))
      setCarga('listo')
    } catch {
      setCarga((previo) => (previo === 'listo' ? previo : 'error'))
    }
  }, [llamar, casoId])

  // Se abre y se cierra según 'abierto'. Al abrir se pide el resumen actual.
  useEffect(() => {
    const elemento = dialogo.current
    if (!elemento) return
    if (abierto && !elemento.open) {
      setResumen(null)
      setError('')
      setCarga('cargando')
      elemento.showModal()
      cargar()
    }
    if (!abierto && elemento.open) elemento.close()
  }, [abierto, cargar])

  async function confirmar() {
    setEnviando(true) // desactiva el botón: evita cerrar dos veces con un doble clic
    setError('')
    try {
      onCerrado(await llamar(`/api/portal/casos/${casoId}/cerrar`, { metodo: 'POST' }))
    } catch (e) {
      // 409: existencias insuficientes u otro cambio. No se cambió nada; se vuelve a pedir el resumen.
      setError(e.errores?.length > 0 ? e.errores.join('. ') : e.message)
      cargar()
    } finally {
      setEnviando(false)
    }
  }

  const bloqueado = !resumen || !resumen.puedeCerrar

  return (
    <dialog ref={dialogo} className="dialogo-cierre" aria-labelledby="titulo-cierre"
      // Esc cierra el cuadro, salvo mientras se envía
      onCancel={(e) => { e.preventDefault(); if (!enviando) onCerrar() }}>
      <h2 id="titulo-cierre">Cerrar el caso</h2>
      <p>
        Al cerrar se genera la factura y se descuentan del inventario los materiales del caso. El cierre no se puede
        anular.
      </p>

      {carga === 'cargando' && <p>Calculando el resumen…</p>}
      {carga === 'error' && (
        <div className="alerta" role="alert">
          No se pudo calcular el resumen. <button type="button" onClick={cargar}>Reintentar</button>
        </div>
      )}

      {resumen && (
        <>
          {resumen.bloqueos.length > 0 && (
            <div className="alerta" role="alert">
              <strong>No se puede cerrar todavía:</strong>
              <ul>{resumen.bloqueos.map((b) => <li key={b}>{b}</li>)}</ul>
            </div>
          )}

          {resumen.lineas.length > 0 && (
            <div className="tabla-contenedor">
              <table className="tabla">
                <thead>
                  <tr>
                    <th>Descripción</th>
                    <th className="num">Cantidad</th>
                    <th className="num">Valor unitario</th>
                    <th className="num">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {resumen.lineas.map((l, i) => (
                    <tr key={i}>
                      <td>
                        {l.descripcion}
                        <small className="detalle-linea">{ETIQUETAS_TIPO_LINEA[l.tipo]}{l.codigo ? ` · Código ${l.codigo}` : ''}</small>
                      </td>
                      <td className="num">{numero(l.cantidad)}</td>
                      <td className="num">{pesos(l.precioUnitario)}</td>
                      <td className="num">{pesos(l.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr><th scope="row" colSpan={3}>Subtotal</th><td className="num">{pesos(resumen.subtotal)}</td></tr>
                  <tr><th scope="row" colSpan={3}>IVA ({resumen.ivaPorcentaje} %)</th><td className="num">{pesos(resumen.iva)}</td></tr>
                  <tr><th scope="row" colSpan={3}>Total</th><td className="num"><strong>{pesos(resumen.total)}</strong></td></tr>
                </tfoot>
              </table>
            </div>
          )}
          <p><small>El IVA depende del tipo de empresa: 19 % para persona jurídica y 0 % para persona natural.</small></p>
        </>
      )}

      {error && <div className="alerta" role="alert">{error}</div>}

      <div className="acciones">
        <button type="button" onClick={onCerrar} disabled={enviando}>Volver</button>
        <button type="button" onClick={confirmar} disabled={enviando || bloqueado}>
          {enviando ? 'Cerrando…' : 'Cerrar caso y generar factura'}
        </button>
      </div>
    </dialog>
  )
}