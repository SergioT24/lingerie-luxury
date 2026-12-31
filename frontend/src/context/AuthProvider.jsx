import { useCallback, useEffect, useMemo, useState } from 'react'
import { AuthContext } from './authContexto'
import { fetchMeApi, loginApi, loginGoogleApi, logoutApi, registerApi, verificarLoginMfaApi } from '../api/auth'

const CLAVE_USUARIO = 'll_usuario'

function leerUsuarioGuardado() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_USUARIO))
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(leerUsuarioGuardado)
  const [cargandoSesion, setCargandoSesion] = useState(import.meta.env.VITE_DEMO === 'false')

  const guardarSesion = useCallback(({ usuario: datosUsuario }) => {
    if (!datosUsuario) return null
    localStorage.setItem(CLAVE_USUARIO, JSON.stringify(datosUsuario))
    setUsuario(datosUsuario)
    return datosUsuario
  }, [])

  const login = useCallback(
    async (email, password, codigoMfa = '') => {
      const data = await loginApi(email, password, codigoMfa)
      if (data.usuario) guardarSesion(data)
      return data.usuario
    },
    [guardarSesion],
  )

  const loginMfa = useCallback(
    async (email, codigo) => {
      const data = await verificarLoginMfaApi(email, codigo)
      if (data.usuario) guardarSesion(data)
      return data.usuario
    },
    [guardarSesion],
  )

  const loginGoogle = useCallback(
    async (credential) => {
      const data = await loginGoogleApi(credential)
      if (data.usuario) guardarSesion(data)
      return data.usuario
    },
    [guardarSesion],
  )

  const registrar = useCallback(
    async (datos) => {
      const data = await registerApi(datos)
      if (data.usuario) guardarSesion(data)
      return data.usuario
    },
    [guardarSesion],
  )

  const cerrarSesion = useCallback(async () => {
    if (import.meta.env.VITE_DEMO === 'false') await logoutApi().catch(() => {})
    localStorage.removeItem(CLAVE_USUARIO)
    setUsuario(null)
  }, [])

  useEffect(() => {
    const limpiarSesion = () => {
      localStorage.removeItem(CLAVE_USUARIO)
      setUsuario(null)
    }
    window.addEventListener('ll:sesion-expirada', limpiarSesion)
    if (import.meta.env.VITE_DEMO === 'false') {
      fetchMeApi().then((data) => {
        setUsuario(data.usuario || null)
        if (data.usuario) localStorage.setItem(CLAVE_USUARIO, JSON.stringify(data.usuario))
        else localStorage.removeItem(CLAVE_USUARIO)
      }).catch(() => {
        localStorage.removeItem(CLAVE_USUARIO)
        setUsuario(null)
      }).finally(() => setCargandoSesion(false))
    }
    return () => window.removeEventListener('ll:sesion-expirada', limpiarSesion)
  }, [])

  const valor = useMemo(
    () => ({
      usuario,
      autenticado: Boolean(usuario),
      cargandoSesion,
      esAdmin: usuario?.rol === 'ADMIN',
      login,
      loginMfa,
      loginGoogle,
      registrar,
      cerrarSesion,
    }),
    [usuario, cargandoSesion, login, loginMfa, loginGoogle, registrar, cerrarSesion],
  )

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}
