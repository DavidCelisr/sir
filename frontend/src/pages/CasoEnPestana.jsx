import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { LIMITE_PESTANAS, usePestanasCasos } from '../pestanas/PestanasCasos.jsx'
import CasoDetalle from './CasoDetalle.jsx'

// Se muestra cuando se llega a un caso que no tiene pestaña y ya hay 10 abiertas: hay que cerrar alguna.
function LimiteDePestanas({ onLiberado }) {
  const { pestanas, quitar } = usePestanasCasos()

  // En cuanto se libera un lugar (desde aquí o con la equis de la barra), el caso se abre solo
  useEffect(() => {
    if (pestanas.length < LIMITE_PESTANAS) onLiberado()
  }, [pestanas.length, onLiberado])

  return (
    <section>
      <h1>Límite de pestañas</h1>
      <div className="alerta" role="alert">
        Ya tiene {LIMITE_PESTANAS} casos abiertos en pestañas. Cierre alguna para abrir este caso.
      </div>
      <ul className="lista-pestanas">
        {pestanas.map((p) => (
          <li key={p.id}>
            <Link to={`/casos/${p.id}`}>Caso {p.codigo ?? p.id}</Link>
            <button type="button" onClick={() => quitar(p.id)}>Cerrar pestaña</button>
          </li>
        ))}
      </ul>
      <p><Link to="/inicio">Volver a la bandeja</Link></p>
    </section>
  )
}

// Cada caso se monta con su propia clave. Al llegar, UNA vez: si ya tiene pestaña o hay lugar, se abre; si no, se
// muestra el panel de límite. Esa decisión no se repite al cerrar pestañas: así, cerrar la pestaña activa no la
// vuelve a abrir mientras se navega a la siguiente.
function Pestana({ id }) {
  const { pestanas, abrir } = usePestanasCasos()
  const idNumero = /^\d+$/.test(id) ? Number(id) : null // una dirección inválida se muestra como «no encontrado»

  const [bloqueado, setBloqueado] = useState(
    () => idNumero !== null && !pestanas.some((p) => p.id === idNumero) && pestanas.length >= LIMITE_PESTANAS,
  )

  useEffect(() => {
    if (idNumero !== null && !bloqueado) abrir(idNumero)
  }, [abrir, idNumero, bloqueado])

  if (bloqueado) return <LimiteDePestanas onLiberado={() => setBloqueado(false)} />
  return <CasoDetalle />
}

// Pantalla de un caso (/casos/:id): el detalle dentro de su pestaña
export default function CasoEnPestana() {
  const { id } = useParams()
  return <Pestana key={id} id={id} />
}