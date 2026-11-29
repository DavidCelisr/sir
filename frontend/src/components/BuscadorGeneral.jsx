import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'

// Buscador general de la cabecera. Busca CASOS por número, nombre del cliente o documento. Está en
// todas las pantallas del portal; al enviar, lleva a la bandeja (/inicio) con la búsqueda en la dirección.
export default function BuscadorGeneral() {
  const { pathname } = useLocation()
  const navegar = useNavigate()
  const [params] = useSearchParams()
  const enInicio = pathname === '/inicio'
  const busquedaActual = enInicio ? (params.get('busqueda') ?? '') : ''
  const [texto, setTexto] = useState(busquedaActual)

  // Si la búsqueda cambia desde la bandeja (por ejemplo, «Quitar filtros»), el cuadro se actualiza
  useEffect(() => { setTexto(busquedaActual) }, [busquedaActual])

  function buscar(e) {
    e.preventDefault()
    // En la bandeja se conservan la vista y los filtros; desde otra pantalla se empieza de cero
    const siguiente = new URLSearchParams(enInicio ? params : undefined)
    const limpio = texto.trim().replace(/\s+/g, ' ')
    if (limpio) siguiente.set('busqueda', limpio)
    else siguiente.delete('busqueda')
    siguiente.delete('pagina') // una búsqueda nueva vuelve a la primera página
    const consulta = siguiente.toString()
    navegar(consulta ? `/inicio?${consulta}` : '/inicio')
  }

  return (
    <form className="buscador-general" role="search" onSubmit={buscar}>
      <label htmlFor="busqueda-general" className="solo-lectores">Buscar casos por número, nombre o documento</label>
      <input id="busqueda-general" type="search" value={texto} maxLength={60} autoComplete="off"
        placeholder="Buscar por número, nombre o documento" onChange={(e) => setTexto(e.target.value)} />
      <button type="submit">Buscar</button>
    </form>
  )
}