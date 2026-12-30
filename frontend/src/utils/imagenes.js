const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '')

/** Prefijo del sitio: '/' en desarrollo, '/lingerie-luxury/' al compilar para GitHub Pages. */
export const BASE_URL = import.meta.env.BASE_URL || '/'

/** Arma la ruta de un archivo estático de frontend/public/images respetando el prefijo del deploy. */
export const rutaImagenPublica = (archivo = '') =>
  `${BASE_URL}images/${String(archivo).replace(/^\/+/, '')}`

export const IMAGEN_PLACEHOLDER = rutaImagenPublica('placeholder.svg')

/**
 * Las imágenes del catálogo demo viven en /images/... (frontend/public).
 * Las imágenes subidas al backend llegan como /media/... y se sirven desde Flask.
 * resolverImagen() deja ambas listas para usar en un <img src>.
 */
export function resolverImagen(url) {
  if (!url) return IMAGEN_PLACEHOLDER
  if (url.startsWith('http') || url.startsWith('data:') || url.startsWith('blob:')) return url
  if (url.startsWith('/images/')) return `${BASE_URL}${url.replace(/^\/+/, '')}`
  return `${API_URL}${url.startsWith('/') ? '' : '/'}${url}`
}

/** Las URLs que devuelve la API son relativas (/media/...): se usan para <img>. */
export function urlImagenApi(archivo) {
  if (!archivo) return ''
  if (archivo.startsWith('http') || archivo.startsWith('/media/')) return archivo
  return `/media/${archivo.replace(/^\/+/, '')}`
}
