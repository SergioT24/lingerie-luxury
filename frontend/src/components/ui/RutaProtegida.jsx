import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/authContexto'
import { EstadoVacio } from './EstadoVacio'
import { Icono } from './Icono'

/**
 * Envuelve rutas privadas.
 * - sin sesión -> redirige a /login recordando a dónde quería ir
 * - soloAdmin -> si el usuario no es ADMIN muestra un 403 amigable
 */
export function RutaProtegida({ children, soloAdmin = false }) {
  const { autenticado, esAdmin, cargandoSesion, usuario } = useAuth()
  const location = useLocation()

  if (cargandoSesion) return <div className="flex min-h-[60vh] items-center justify-center text-sm text-ink/60">Validando sesión…</div>

  if (import.meta.env.VITE_DEMO === 'false' && !cargandoSesion && !usuario) {
    return <Navigate to="/login" replace state={{ desde: location.pathname }} />
  }

  if (!autenticado) {
    return <Navigate to="/login" replace state={{ desde: location.pathname }} />
  }

  if (soloAdmin && !esAdmin) {
    return (
      <EstadoVacio
        titulo="Acceso restringido"
        texto="Esta sección es solo para administradores de Lingerie Luxury. Si creés que es un error, escribinos."
        accionTexto="Volver al inicio"
        accionA="/"
        icono={<Icono nombre="candado" className="h-7 w-7" />}
      />
    )
  }

  return children
}
