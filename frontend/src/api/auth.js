import client from './client'
import { MODO_DEMO } from './catalogo'

/** Usuarios de mentira para probar la interfaz cuando VITE_DEMO=true. */
export const USUARIOS_DEMO = [
  { id: 1, nombre: 'Admin Demo', email: 'admin@lingerieluxury.com', password: 'admin123', rol: 'ADMIN' },
  { id: 2, nombre: 'Clienta Demo', email: 'cliente@demo.com', password: 'cliente123', rol: 'CLIENTE' },
]

const esperar = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms))
const sinPassword = ({ password: _password, ...usuario }) => usuario

export async function loginApi(email, password, codigoMfa = '') {
  if (MODO_DEMO) {
    await esperar()
    const encontrado = USUARIOS_DEMO.find(
      (u) => u.email.toLowerCase() === String(email).trim().toLowerCase() && u.password === password,
    )
    if (!encontrado) throw new Error('Email o contraseña incorrectos.')
    if (encontrado.rol === 'ADMIN') throw new Error('El modo demo no habilita acceso de administrador. Usá la API con 2FA configurado.')
    return { token: `demo.${btoa(encontrado.email)}.${Date.now()}`, usuario: sinPassword(encontrado) }
  }
  const { data } = await client.post('/api/auth/login', { email, password, codigo_mfa: codigoMfa })
  return { ...data, usuario: data.usuario || null }
}

export async function loginGoogleApi(credential) {
  if (MODO_DEMO) throw new Error('Google Sign-In requiere el modo persistente.')
  const { data } = await client.post('/api/auth/google', { credential })
  return { ...data, usuario: data.usuario || null }
}

export async function registerApi(datos) {
  if (MODO_DEMO) {
    await esperar()
    if (datos.password !== datos.confirmarPassword) {
      throw new Error('Las contraseñas no coinciden.')
    }
    return { mensaje: 'Modo demo: no se registró una cuenta real ni se envió un correo.' }
  }
  const { data } = await client.post('/api/auth/register', {
    nombre: datos.nombre,
    email: datos.email,
    password: datos.password,
  })
  return data
}

export async function fetchMeApi() {
  if (MODO_DEMO) {
    try {
      return { usuario: JSON.parse(localStorage.getItem('ll_usuario')) }
    } catch {
      return { usuario: null }
    }
  }
  try {
    const { data } = await client.get('/api/auth/me')
    return data
  } catch (error) {
    if (error?.response?.status === 401) return { usuario: null }
    throw error
  }
}

export async function logoutApi() {
  if (MODO_DEMO) return { mensaje: 'Sesión cerrada.' }
  const { data } = await client.post('/api/auth/logout')
  return data
}

export async function verificarEmailApi(token) {
  const { data } = await client.post('/api/auth/verify-email', { token })
  return data
}

export async function reenviarVerificacionApi(email) {
  const { data } = await client.post('/api/auth/resend-verification', { email })
  return data
}

export async function solicitarResetApi(email) {
  const { data } = await client.post('/api/auth/password-reset/request', { email })
  return data
}

export async function confirmarResetApi(token, password) {
  const { data } = await client.post('/api/auth/password-reset/confirm', { token, password })
  return data
}

export async function prepararMfaLinkApi(token) {
  const { data } = await client.post('/api/auth/mfa/setup-link', { token })
  return data
}

export async function setupMfaLinkApi(token) {
  const { data } = await client.post('/api/auth/mfa/setup-link', { token })
  return data
}

export async function reenviarMfaAdminApi(email) {
  const { data } = await client.post('/api/auth/mfa/resend-setup', { email })
  return data
}

export async function confirmarMfaApi(codigo) {
  const { data } = await client.post('/api/auth/mfa/enable', { codigo })
  return data
}

export async function loginConCodigoMfaSetup(email, password, codigoMfa) {
  const { data } = await client.post('/api/auth/login', { email, password, codigo_mfa: codigoMfa })
  return data
}
