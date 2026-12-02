
/*
 * Cliente HTTP único del frontend.
 * Todas las pantallas se comunican con el backend por aquí.
 */

// Función que se ejecuta cuando expira o falla una sesión autenticada (la del portal).
let alExpirar = null

export const alExpirarSesion = (funcion) => {
  alExpirar = funcion
}

// Error personalizado para las respuestas fallidas del backend.
export class ErrorApi extends Error {
  constructor(estado, mensaje, errores = []) {
    super(mensaje)
    this.name = 'ErrorApi'
    this.estado = estado
    this.errores = errores
  }
}

// Realizar peticiones HTTP al backend.
// 'alExpirar' (opcional) es el manejador propio de esa llamada para un 401: lo usa la sesión
// del superadministrador, que es independiente de la del portal. Sin él se usa el global.
export async function llamarApi(
  ruta,
  { metodo = 'GET', cuerpo, token, alExpirar: alExpirarLlamada } = {}
) {
  let respuesta

  try {
    respuesta = await fetch(ruta, {
      method: metodo,
      headers: {
        ...(cuerpo !== undefined
          ? { 'Content-Type': 'application/json' }
          : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
    })
  } catch {
    throw new ErrorApi(0, 'No se pudo conectar con el servidor')
  }

  // Intentar interpretar la respuesta como JSON.
  const datos = await respuesta.json().catch(() => null)

  if (!respuesta.ok) {
    const porDefecto = respuesta.status >= 500
      ? 'El servidor no está disponible. Intente más tarde.'
      : 'Ocurrió un error inesperado'

    // Si una petición autenticada devuelve 401, notificar
    // al módulo de sesión que corresponda para cerrar la sesión.
    const manejador = alExpirarLlamada ?? alExpirar
    if (token && respuesta.status === 401 && manejador) {
      try {
        manejador()
      } catch {
        // No ocultar el error HTTP original.
      }
    }

    throw new ErrorApi(
      respuesta.status,
      datos?.error ?? porDefecto,
      datos?.errores ?? [],
    )
  }

  return datos
}
