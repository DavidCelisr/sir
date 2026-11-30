import { useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { LIMITE_PESTANAS, usePestanasCasos } from '../pestanas/PestanasCasos.jsx'

// Barra de pestañas de la cabecera: «Casos» (la bandeja) es fija y permanente; cada caso abierto agrega una
// pestaña con su salida, hasta 10. Es una navegación de enlaces: cada pestaña es una ruta real.
export default function BarraPestanas() {
  const { pestanas, bandeja, quitar, recordarBandeja } = usePestanasCasos()
  const { pathname, search } = useLocation()
  const navegar = useNavigate()

  const enBandeja = pathname === '/inicio'
  const idActivo = /^\/casos\/(\d+)$/.exec(pathname)?.[1] // «/casos/nuevo» no es una pestaña

  // La bandeja se recuerda con su vista, filtros y búsqueda, para volver a ella tal como se dejó
  useEffect(() => {
    if (enBandeja) recordarBandeja(search)
  }, [enBandeja, search, recordarBandeja])

  const destinoBandeja = `/inicio${bandeja}`

  function cerrar(id) {
    const indice = pestanas.findIndex((p) => p.id === id)
    const quedan = pestanas.filter((p) => p.id !== id)
    quitar(id)
    // Si se cierra la pestaña activa, se pasa a la vecina o, si no quedan, a la bandeja
    if (idActivo === String(id)) {
      const vecina = quedan[indice] ?? quedan[indice - 1]
      navegar(vecina ? `/casos/${vecina.id}` : destinoBandeja)
    }
    // La equis desaparece al cerrar: el foco pasa a la pestaña fija para no perderlo
    document.getElementById('pestana-bandeja')?.focus()
  }

  return (
    <nav className="pestanas" aria-label="Bandeja y casos abiertos">
      <ul>
        <li className={enBandeja ? 'pestana pestana-fija activa' : 'pestana pestana-fija'}>
          <Link id="pestana-bandeja" to={destinoBandeja} aria-current={enBandeja ? 'page' : undefined}>Casos</Link>
        </li>
        {pestanas.map((p) => {
          const activa = idActivo === String(p.id)
          const nombre = p.codigo ?? '…'
          return (
            <li key={p.id} className={activa ? 'pestana activa' : 'pestana'}>
              <Link to={`/casos/${p.id}`} aria-current={activa ? 'page' : undefined}>Caso {nombre}</Link>
              <button type="button" aria-label={`Cerrar la pestaña del caso ${nombre}`} onClick={() => cerrar(p.id)}>✕</button>
            </li>
          )
        })}
      </ul>
      {pestanas.length > 0 && (
        <small className="contador-pestanas">{pestanas.length} de {LIMITE_PESTANAS} casos abiertos</small>
      )}
    </nav>
  )
}