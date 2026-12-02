// Token de la sesión del superadministrador. Usa una clave DISTINTA a la del portal
// ('sir.token') para que las dos sesiones nunca se mezclen, ni siquiera en la misma pestaña.
// sessionStorage: sobrevive a una recarga pero se borra al cerrar la pestaña.
const CLAVE = 'sir.superadmin.token'

export const guardarTokenSuperadmin = (token) => { try { sessionStorage.setItem(CLAVE, token) } catch { /* sin almacenamiento */ } }
export const leerTokenSuperadmin = () => { try { return sessionStorage.getItem(CLAVE) } catch { return null } }
export const borrarTokenSuperadmin = () => { try { sessionStorage.removeItem(CLAVE) } catch { /* sin almacenamiento */ } }
