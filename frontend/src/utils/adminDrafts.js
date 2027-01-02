const CLAVE_BASE = 'll_admin_draft'
const borradores = new Map()

export function claveBorrador(seccion, id = 'actual') {
  return `${CLAVE_BASE}:${seccion}:${String(id)}`
}

export function cargarBorrador(seccion, id = 'actual') {
  try {
    const valor = sessionStorage.getItem(claveBorrador(seccion, id))
    return valor ? JSON.parse(valor) : null
  } catch {
    return null
  }
}

export function guardarBorrador(seccion, id, valor) {
  try {
    sessionStorage.setItem(claveBorrador(seccion, id), JSON.stringify(valor))
  } catch {
    // Si el navegador bloquea sessionStorage, la sesión en memoria sigue disponible.
  }
  borradores.set(claveBorrador(seccion, id), valor)
}

export function limpiarBorrador(seccion, id = 'actual') {
  const clave = claveBorrador(seccion, id)
  sessionStorage.removeItem(clave)
  borradores.delete(clave)
  borrarCambioPendiente(clave)
}

export function guardarArchivoBorrador(seccion, id, campo, archivo) {
  const clave = claveBorrador(seccion, id)
  if (!borradores.has(clave)) borradores.set(clave, {})
  borradores.get(clave)[campo] = archivo
}

export function cargarArchivoBorrador(seccion, id, campo) {
  const valor = borradores.get(claveBorrador(seccion, id))
  return valor?.[campo] || null
}

export function borrarArchivoBorrador(seccion, id, campo) {
  const valor = borradores.get(claveBorrador(seccion, id))
  if (valor) delete valor[campo]
}

export function guardarArchivosBorrador(seccion, id, archivos) {
  const clave = claveBorrador(seccion, id)
  if (!borradores.has(clave)) borradores.set(clave, {})
  borradores.get(clave).archivos = Array.from(archivos || [])
}

export function cargarArchivosBorrador(seccion, id) {
  const valor = borradores.get(claveBorrador(seccion, id))
  return Array.from(valor?.archivos || [])
}

const cambiosPendientes = new Map()

export function marcarCambioPendiente(clave, descripcion, ruta = '/admin') {
  cambiosPendientes.set(clave, { descripcion, ruta })
}

export function borrarCambioPendiente(clave) {
  cambiosPendientes.delete(clave)
}

export function hayCambiosPendientes() {
  return cambiosPendientes.size > 0
}

export function obtenerCambiosPendientes() {
  return [...cambiosPendientes.entries()].map(([clave, valor]) => ({ clave, ...valor }))
}

export function confirmarCambiosPendientes(rutaDestino = null) {
  if (!hayCambiosPendientes()) return true
  const cambios = obtenerCambiosPendientes()
  const detalle = cambios.map((cambio) => `• ${cambio.descripcion}`).join('\n')
  return window.confirm(
    `Hay cambios sin guardar:\n\n${detalle}\n\nSi continuás, podrás volver a esta sección desde el borrador temporal.`,
  )
}

if (typeof window !== 'undefined' && !window.__ll_admin_beforeunload_instalado) {
  window.__ll_admin_beforeunload_instalado = true
  window.addEventListener('beforeunload', (evento) => {
    if (!hayCambiosPendientes()) return undefined
    evento.preventDefault()
    evento.returnValue = ''
    return ''
  })
}
