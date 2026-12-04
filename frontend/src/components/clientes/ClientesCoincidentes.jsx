import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useSesion } from '../../auth/SesionContext.jsx'
import { etiquetaTipoDocumento } from '../../utils/clientes.js'
import { numero } from '../../utils/formato.js'

const MINIMO = 2 // igual que el backend: con menos de 2 caracteres GET /clientes responde 400
const MAXIMO_TEXTO = 60
const MOSTRAR = 5 // cuántos clientes se listan; si hay más, se pide afinar la búsqueda

// Bloque «Clientes» de la bandeja: cuando hay una búsqueda, muestra los clientes de la empresa cuyo nombre o
// documento coinciden, cada uno con un enlace a su ficha. Es una ayuda para llegar a la ficha: no cambia la lista de
// casos ni se pagina (con más de 5 coincidencias se pide escribir más). Si no hay coincidencias o la búsqueda es
// demasiado corta, no se muestra nada.
export default function ClientesCoincidentes({ busqueda }) {
  const { llamar } = useSesion()
  const texto = busqueda.trim().replace(/\s+/g, ' ')
  const valida = texto.length >= MINIMO && texto.length <= MAXIMO_TEXTO
  const [resultado, setResultado] = useState({ carga: 'cargando', datos: null })

  useEffect(() => {
    if (!valida) return undefined
    let activo = true // descarta la respuesta si la búsqueda cambió o la pantalla se cerró
    setResultado({ carga: 'cargando', datos: null })
    llamar(`/api/portal/clientes?${new URLSearchParams({ busqueda: texto })}`)
      .then((datos) => { if (activo) setResultado({ carga: 'listo', datos }) })
      .catch(() => { if (activo) setResultado({ carga: 'error', datos: null }) })
    return () => { activo = false }
  }, [llamar, texto, valida])

  if (!valida) return null

  // Un fallo de este bloque no afecta a la bandeja: solo se avisa
  if (resultado.carga === 'error') {
    return <p><small className="error" role="alert">No se pudieron consultar los clientes.</small></p>
  }
  if (resultado.carga !== 'listo' || resultado.datos.total === 0) return null

  const { clientes, total } = resultado.datos
  return (
    <section className="info" aria-labelledby="titulo-clientes-coincidentes">
      <h2 id="titulo-clientes-coincidentes">Clientes</h2>
      <ul>
        {clientes.slice(0, MOSTRAR).map((c) => (
          <li key={c.id}>
            <Link to={`/clientes/${c.id}`}>{c.nombre}</Link>
            {' · '}{etiquetaTipoDocumento(c.tipoDocumento)} {c.numeroDocumento}
          </li>
        ))}
      </ul>
      {total > MOSTRAR && (
        <p><small>Hay {numero(total)} clientes que coinciden: escriba más para afinar.</small></p>
      )}
    </section>
  )
}