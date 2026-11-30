import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

// Pestañas de casos: la bandeja es la pestaña fija; cada caso que se abre agrega una, hasta 10.
export const LIMITE_PESTANAS = 10
const CLAVE = 'sir.pestanas' // sessionStorage: sobrevive a F5 y se borra al salir del portal

// Lee las pestañas guardadas, descartando lo que no tenga la forma esperada, los repetidos y lo que pase del límite
function leer() {
  try {
    const guardado = JSON.parse(sessionStorage.getItem(CLAVE) ?? '[]')
    if (!Array.isArray(guardado)) return []
    const vistos = new Set()
    const validas = []
    for (const p of guardado) {
      const ok = p && Number.isInteger(p.id) && p.id > 0 && (p.codigo === null || typeof p.codigo === 'string')
      if (ok && !vistos.has(p.id)) {
        vistos.add(p.id)
        validas.push({ id: p.id, codigo: p.codigo })
      }
    }
    return validas.slice(0, LIMITE_PESTANAS)
  } catch {
    return []
  }
}

const Contexto = createContext(null)

export function ProveedorPestanasCasos({ children }) {
  const [pestanas, setPestanas] = useState(leer) // [{ id, codigo }] en el orden en que se abrieron
  const [bandeja, setBandeja] = useState('') // la búsqueda de la dirección con que se dejó la bandeja ("?vista=mis…")

  // Se guardan en cada cambio. Sin almacenamiento disponible, viven solo en memoria.
  useEffect(() => {
    try { sessionStorage.setItem(CLAVE, JSON.stringify(pestanas)) } catch { /* nada */ }
  }, [pestanas])

  // Al salir del portal (cerrar sesión, sesión vencida) se borran. Con F5 la página se descarga sin ejecutar esto.
  useEffect(() => () => {
    try { sessionStorage.removeItem(CLAVE) } catch { /* nada */ }
  }, [])

  // Abre la pestaña de un caso. Es idempotente y respeta el límite: la comprobación va DENTRO de la actualización.
  const abrir = useCallback((id) => {
    setPestanas((previas) => {
      if (previas.some((p) => p.id === id) || previas.length >= LIMITE_PESTANAS) return previas
      return [...previas, { id, codigo: null }]
    })
  }, [])

  // El número del caso se conoce cuando carga su detalle
  const fijarCodigo = useCallback((id, codigo) => {
    setPestanas((previas) => (
      previas.some((p) => p.id === id && p.codigo !== codigo)
        ? previas.map((p) => (p.id === id ? { ...p, codigo } : p))
        : previas
    ))
  }, [])

  const quitar = useCallback((id) => {
    setPestanas((previas) => (previas.some((p) => p.id === id) ? previas.filter((p) => p.id !== id) : previas))
  }, [])

  const recordarBandeja = useCallback((busqueda) => setBandeja(busqueda), [])

  const valor = useMemo(
    () => ({ pestanas, bandeja, abrir, fijarCodigo, quitar, recordarBandeja }),
    [pestanas, bandeja, abrir, fijarCodigo, quitar, recordarBandeja],
  )
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

export function usePestanasCasos() {
  const contexto = useContext(Contexto)
  if (!contexto) throw new Error('usePestanasCasos debe usarse dentro de ProveedorPestanasCasos')
  return contexto
}