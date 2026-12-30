// Instancia única de axios: TODA la app habla con el backend a través de acá.
import axios from 'axios'

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '')

const client = axios.create({
  baseURL: API_URL,
  timeout: 20000,
  withCredentials: true,
})

client.interceptors.response.use((respuesta) => respuesta, (error) => {
  if (error?.response?.status === 401 && !error?.response?.data?.mfa_requerido && !error?.response?.data?.configurar_mfa) {
    localStorage.removeItem('ll_usuario')
    window.dispatchEvent(new Event('ll:sesion-expirada'))
  }
  return Promise.reject(error)
})

// Marca peticiones mutables para validar el origen cuando la sesión usa cookie HttpOnly.
client.interceptors.request.use((config) => {
  if (!['get', 'head', 'options'].includes(String(config.method || 'get').toLowerCase())) {
    config.headers['X-Requested-With'] = 'XMLHttpRequest'
  }
  return config
})

/** Extrae un mensaje legible de los errores que devuelve Flask. */
export function mensajeDeError(error, porDefecto = 'Ocurrió un error. Intentá nuevamente.') {
  const data = error?.response?.data
  if (data?.error) return data.error
  if (data?.mensaje) return data.mensaje
  if (error?.code === 'ERR_NETWORK') {
    return 'No pudimos conectarnos con el servidor. Revisá que el backend esté corriendo.'
  }
  return error?.message || porDefecto
}

export default client
