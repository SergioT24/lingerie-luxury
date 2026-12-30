const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '')

export const IMAGEN_PLACEHOLDER = '/images/placeholder.svg'

/**
 * Las imágenes del catálogo demo viven en /images/... (frontend/public).
 * Las imágenes subidas al backend llegan como /media/... y se sirven desde Flask.
 * resolverImagen() deja ambas listas para usar en un <img src>.
 */
export function resolverImagen(url) {
  if (!url) return IMAGEN_PLACEHOLDER
  if (url.startsWith('http') || url.startsWith('data:') || url.startsWith('blob:')) return url
  if (url.startsWith('/images/')) return url
  return `${API_URL}${url.startsWith('/') ? '' : '/'}${url}`
}

/** Las URLs que devuelve la API son relativas (/media/...): se usan para <img>. */
export function urlImagenApi(archivo) {
  if (!archivo) return ''
  if (archivo.startsWith('http') || archivo.startsWith('/media/')) return archivo
  return `/media/${archivo.replace(/^\/+/, '')}`
}
