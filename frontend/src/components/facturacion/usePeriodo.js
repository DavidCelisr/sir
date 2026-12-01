import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { fechaValida, periodoEsteMes } from '../../utils/facturacion.js'

// El período vive en la dirección (?desde=…&hasta=…): lo comparten las pestañas Facturas y Métricas, sobrevive a F5
// y se puede copiar el enlace. Sin parámetros válidos, rige «Este mes».
export default function usePeriodo() {
  const [parametros, setParametros] = useSearchParams()
  const porDefecto = useMemo(() => periodoEsteMes(), [])
  const desde = fechaValida(parametros.get('desde')) ?? porDefecto.desde
  const hasta = fechaValida(parametros.get('hasta')) ?? porDefecto.hasta

  const cambiar = useCallback((nuevo) => {
    setParametros((previos) => {
      const siguientes = new URLSearchParams(previos)
      siguientes.set('desde', nuevo.desde)
      siguientes.set('hasta', nuevo.hasta)
      return siguientes
    })
  }, [setParametros])

  return { desde, hasta, cambiar }
}